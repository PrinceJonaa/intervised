// Zero-dependency Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID ES256 JWT)
// using Web Crypto API on Cloudflare Workers and Node >= 22.
import type { Env } from "./worker.ts";

const reply = (status: number, body: object) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });

const enc = new TextEncoder();

export function b64urlEncode(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function b64urlDecode(input: string): Uint8Array {
  const clean = input.trim().replaceAll("-", "+").replaceAll("_", "/");
  const pad = clean.length % 4 === 0 ? "" : "=".repeat(4 - (clean.length % 4));
  const bin = atob(clean + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, toArrayBuffer(data)));
}

// RFC 5869 HKDF (single 32-byte block max via info || 0x01)
async function hkdf(
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  const prk = await hmacSha256(salt, ikm);
  const okm = await hmacSha256(prk, concatBytes(info, new Uint8Array([1])));
  return okm.slice(0, length);
}

// RFC 8291 aes128gcm content encryption for Web Push payloads.
export async function encryptWebPushPayload(
  payloadJson: string,
  recipientP256dhB64: string,
  recipientAuthB64: string,
): Promise<Uint8Array> {
  const uaPublicBytes = b64urlDecode(recipientP256dhB64);
  const authSecret = b64urlDecode(recipientAuthB64);
  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 0x04) {
    throw new Error("Invalid p256dh public key.");
  }
  if (authSecret.length !== 16) {
    throw new Error("Invalid auth secret.");
  }

  const uaPublicKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(uaPublicBytes),
    { name: "ECDH", namedCurve: "P-256" },
    true,
    [],
  );

  const asKeyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const asPublicBytes = new Uint8Array(
    await crypto.subtle.exportKey("raw", asKeyPair.publicKey),
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: uaPublicKey },
      asKeyPair.privateKey,
      256,
    ),
  );

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyInfo = concatBytes(enc.encode("WebPush: info\0"), uaPublicBytes, asPublicBytes);
  const ikm = await hkdf(authSecret, sharedSecret, keyInfo, 32);

  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);

  const aesKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(cek),
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );
  // Single final record delimiter 0x02 per RFC 8188.
  const padded = concatBytes(enc.encode(payloadJson), new Uint8Array([2]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: toArrayBuffer(nonce), tagLength: 128 },
      aesKey,
      toArrayBuffer(padded),
    ),
  );

  // Header: salt (16) | rs (4 BE = 4096) | idlen (1 = 65) | keyid (65)
  const rs = new Uint8Array([0x00, 0x00, 0x10, 0x00]);
  const idlen = new Uint8Array([asPublicBytes.length]);
  return concatBytes(salt, rs, idlen, asPublicBytes, ciphertext);
}

// Convert DER ECDSA signature (if runtime emits DER) to raw 64-byte IEEE P1363 (r||s).
function ensureRawEcdsaSig(sig: Uint8Array): Uint8Array {
  if (sig.length === 64) return sig;
  if (sig[0] !== 0x30) return sig;
  let pos = 2;
  if (sig[1] & 0x80) pos = 2 + (sig[1] & 0x7f);
  if (sig[pos] !== 0x02) throw new Error("Invalid DER signature.");
  const rLen = sig[pos + 1];
  let r = sig.slice(pos + 2, pos + 2 + rLen);
  pos += 2 + rLen;
  if (sig[pos] !== 0x02) throw new Error("Invalid DER signature.");
  const sLen = sig[pos + 1];
  let s = sig.slice(pos + 2, pos + 2 + sLen);
  if (r.length > 32) r = r.slice(r.length - 32);
  if (s.length > 32) s = s.slice(s.length - 32);
  const out = new Uint8Array(64);
  out.set(r, 32 - r.length);
  out.set(s, 64 - s.length);
  return out;
}

// RFC 8292 VAPID ES256 Authorization header.
export async function buildVapidHeaders(
  endpointUrl: string,
  vapidPublicB64: string,
  vapidPrivatePkcs8B64: string,
  subject: string,
): Promise<{ Authorization: string }> {
  const origin = new URL(endpointUrl).origin;
  const headerB64 = b64urlEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const bodyB64 = b64urlEncode(enc.encode(JSON.stringify({ aud: origin, exp, sub: subject })));
  const unsigned = `${headerB64}.${bodyB64}`;

  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    toArrayBuffer(b64urlDecode(vapidPrivatePkcs8B64)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const rawSig = ensureRawEcdsaSig(
    new Uint8Array(
      await crypto.subtle.sign(
        { name: "ECDSA", hash: "SHA-256" },
        privateKey,
        enc.encode(unsigned),
      ),
    ),
  );
  const jwt = `${unsigned}.${b64urlEncode(rawSig)}`;
  return {
    Authorization: `vapid t=${jwt}, k=${vapidPublicB64}`,
  };
}

function isSafePushEndpoint(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length < 12 || raw.length > 2048) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h.endsWith(".local") ||
      h.endsWith(".internal") ||
      /^(\d+\.){3}\d+$/.test(h) ||
      h.startsWith("[")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isPushConfigured(env: Env): boolean {
  return Boolean(
    env.VAPID_PUBLIC_KEY &&
      env.VAPID_PRIVATE_KEY &&
      env.VAPID_SUBJECT,
  );
}

export async function sendPushToPrincipal(
  env: Env,
  principal: string,
  message: { title: string; body: string; url?: string; privateBody?: string },
): Promise<{ sent: number; failed: number; revoked: number }> {
  if (!isPushConfigured(env)) return { sent: 0, failed: 0, revoked: 0 };
  const [rows] = await env.DB.batch([
    env.DB.prepare(
      "SELECT id, endpoint, p256dh, auth, generic_preview FROM push_subscriptions WHERE principal=? AND revoked_at IS NULL LIMIT 20",
    ).bind(principal),
  ]);
  const safePath =
    typeof message.url === "string" &&
    message.url.startsWith("/") &&
    !message.url.startsWith("//")
      ? message.url
      : "/account";

  let sent = 0;
  let failed = 0;
  let revoked = 0;

  for (const row of rows.results) {
    const id = String(row.id);
    const endpoint = String(row.endpoint);
    const p256dh = String(row.p256dh);
    const auth = String(row.auth);
    const generic = Number(row.generic_preview ?? 1) === 1;
    const bodyText = generic
      ? message.body
      : (message.privateBody || message.body);

    try {
      const payload = JSON.stringify({
        title: message.title.slice(0, 80),
        body: bodyText.slice(0, 140),
        url: safePath,
      });
      const encrypted = await encryptWebPushPayload(payload, p256dh, auth);
      const vapid = await buildVapidHeaders(
        endpoint,
        env.VAPID_PUBLIC_KEY!,
        env.VAPID_PRIVATE_KEY!,
        env.VAPID_SUBJECT!,
      );
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          ...vapid,
          "Content-Encoding": "aes128gcm",
          "Content-Type": "application/octet-stream",
          TTL: "86400",
          Urgency: "normal",
        },
        body: toArrayBuffer(encrypted),
      });
      if (res.status >= 200 && res.status < 300) {
        sent++;
        await env.DB.batch([
          env.DB.prepare(
            "UPDATE push_subscriptions SET last_sent_at=unixepoch(), updated_at=unixepoch() WHERE id=?",
          ).bind(id),
        ]);
      } else if (res.status === 404 || res.status === 410) {
        revoked++;
        await env.DB.batch([
          env.DB.prepare(
            "UPDATE push_subscriptions SET revoked_at=unixepoch(), updated_at=unixepoch() WHERE id=?",
          ).bind(id),
        ]);
      } else {
        failed++;
      }
    } catch {
      failed++;
    }
  }
  return { sent, failed, revoked };
}

export async function pushAction(
  env: Env,
  digest: string,
  input: Record<string, unknown>,
) {
  const member = await env.DB.prepare(
    "SELECT s.principal FROM member_sessions s JOIN studio_members m ON m.principal=s.principal WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1",
  )
    .bind(digest)
    .first();
  if (!member) return reply(403, { error: "Sign in required." });
  const principal = String(member.principal);
  const op = String(input.operation ?? "status");
  const configured = isPushConfigured(env);

  if (op === "status") {
    const [res] = await env.DB.batch([
      env.DB.prepare(
        "SELECT count(*) AS n, COALESCE(MIN(generic_preview), 1) AS generic FROM push_subscriptions WHERE principal=? AND revoked_at IS NULL",
      ).bind(principal),
    ]);
    const row = res.results[0] ?? {};
    return reply(200, {
      configured,
      publicKey: configured ? env.VAPID_PUBLIC_KEY! : null,
      subscriptionCount: Number(row.n ?? 0),
      genericPreview: Number(row.generic ?? 1) === 1,
    });
  }

  if (op === "subscribe") {
    if (!configured) {
      return reply(503, { error: "Push delivery keys are not configured on the server." });
    }
    const sub = input.subscription as Record<string, unknown> | undefined;
    const keys = (sub?.keys ?? {}) as Record<string, unknown>;
    const endpoint = sub?.endpoint;
    const p256dh = keys.p256dh;
    const auth = keys.auth;
    if (
      !isSafePushEndpoint(endpoint) ||
      typeof p256dh !== "string" ||
      typeof auth !== "string"
    ) {
      return reply(400, { error: "Invalid push subscription payload." });
    }
    try {
      const pubBytes = b64urlDecode(p256dh);
      const authBytes = b64urlDecode(auth);
      if (pubBytes.length !== 65 || pubBytes[0] !== 0x04 || authBytes.length !== 16) {
        return reply(400, { error: "Invalid push encryption keys." });
      }
    } catch {
      return reply(400, { error: "Malformed push encryption keys." });
    }
    const generic = input.genericPreview === false ? 0 : 1;
    const ua = String(input.userAgent ?? "").slice(0, 180);
    const id = await sha256Hex(endpoint);

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO push_subscriptions(id, principal, endpoint, p256dh, auth, generic_preview, user_agent, created_at, updated_at, revoked_at)
         VALUES(?, ?, ?, ?, ?, ?, ?, unixepoch(), unixepoch(), NULL)
         ON CONFLICT(id) DO UPDATE SET
           principal=excluded.principal,
           p256dh=excluded.p256dh,
           auth=excluded.auth,
           generic_preview=excluded.generic_preview,
           user_agent=excluded.user_agent,
           updated_at=unixepoch(),
           revoked_at=NULL`,
      ).bind(id, principal, endpoint, p256dh, auth, generic, ua),
    ]);
    return reply(200, { ok: true, id, genericPreview: generic === 1 });
  }

  if (op === "unsubscribe") {
    const endpoint = input.endpoint;
    if (typeof endpoint === "string" && endpoint.length > 0) {
      const id = await sha256Hex(endpoint);
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE push_subscriptions SET revoked_at=unixepoch(), updated_at=unixepoch() WHERE id=? AND principal=?",
        ).bind(id, principal),
      ]);
    } else {
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE push_subscriptions SET revoked_at=unixepoch(), updated_at=unixepoch() WHERE principal=? AND revoked_at IS NULL",
        ).bind(principal),
      ]);
    }
    return reply(200, { ok: true });
  }

  if (op === "preference") {
    const generic = input.genericPreview === false ? 0 : 1;
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE push_subscriptions SET generic_preview=?, updated_at=unixepoch() WHERE principal=? AND revoked_at IS NULL",
      ).bind(generic, principal),
    ]);
    return reply(200, { ok: true, genericPreview: generic === 1 });
  }

  if (op === "test") {
    if (!configured) {
      return reply(503, { error: "Push delivery keys are not configured on the server." });
    }
    const result = await sendPushToPrincipal(env, principal, {
      title: "Intervised Studio",
      body: "You have a studio update. Open Intervised to view.",
      privateBody: "Background Web Push is active for your Intervised account.",
      url: "/account",
    });
    return reply(200, { ok: true, ...result });
  }

  return reply(400, { error: "Unknown push operation." });
}
