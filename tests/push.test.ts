import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare } from "miniflare";
import {
  b64urlEncode,
  b64urlDecode,
  buildVapidHeaders,
  encryptWebPushPayload,
} from "../cloudflare/push.ts";

async function makeP256KeyPair() {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const pubRaw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const privPkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  return {
    publicKey: b64urlEncode(pubRaw),
    privateKey: b64urlEncode(privPkcs8),
    cryptoPub: pair.publicKey,
  };
}

test("Web Push VAPID ES256 JWT signs cleanly and encrypts aes128gcm payload", async () => {
  const vapid = await makeP256KeyPair();
  const { Authorization } = await buildVapidHeaders(
    "https://fcm.googleapis.com/fcm/send/example-token",
    vapid.publicKey,
    vapid.privateKey,
    "mailto:contact@intervised.com",
  );
  assert.match(Authorization, /^vapid t=[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+, k=/);

  const jwt = Authorization.split(" ")[1].replace(/^t=/, "").replace(/,$/, "");
  const [h, p, s] = jwt.split(".");
  const ok = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    vapid.cryptoPub,
    b64urlDecode(s) as BufferSource,
    new TextEncoder().encode(`${h}.${p}`),
  );
  assert.equal(ok, true);

  const ua = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const uaPub = b64urlEncode(new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey)));
  const auth = b64urlEncode(crypto.getRandomValues(new Uint8Array(16)));
  const encrypted = await encryptWebPushPayload(
    JSON.stringify({ title: "Intervised", body: "Test" }),
    uaPub,
    auth,
  );
  // RFC 8188 header: 16 salt + 4 rs (4096) + 1 idlen (65) + 65 keyid + ciphertext >= 16 tag
  assert.ok(encrypted.length > 16 + 4 + 1 + 65 + 16);
  assert.equal(encrypted[20], 65);
  assert.equal(encrypted[21], 0x04);
});

test("push_subscriptions enforces authentication, validation, and principal isolation", async () => {
  const vapid = await makeP256KeyPair();
  const mf = new Miniflare({
    modules: true,
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: { DB: "push-test-db" },
    bindings: {
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
      VAPID_SUBJECT: "mailto:contact@intervised.com",
    },
  });
  try {
    const db = await mf.getD1Database("DB");
    const schema = readFileSync("cloudflare/inquiries.sql", "utf8");
    for (const stmt of schema
      .split(";")
      .map((s) => s.replace(/--.*$/gm, "").trim())
      .filter(Boolean)) {
      await db.prepare(stmt).run();
    }

    const tokenA = "a".repeat(64);
    const tokenB = "b".repeat(64);
    const digest = async (t: string) =>
      Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");

    await db.batch([
      db.prepare("INSERT INTO studio_members(principal,active) VALUES('user-a',1),('user-b',1)"),
      db.prepare("INSERT INTO member_sessions(digest,principal,expires) VALUES(?,?,unixepoch()+900)").bind(await digest(tokenA), "user-a"),
      db.prepare("INSERT INTO member_sessions(digest,principal,expires) VALUES(?,?,unixepoch()+900)").bind(await digest(tokenB), "user-b"),
    ]);

    const post = async (body: object, token?: string) =>
      mf.dispatchFetch("https://www.intervised.com/api/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://www.intervised.com",
          ...(token ? { Cookie: `__Host-review=${token}` } : {}),
        },
        body: JSON.stringify(body),
      });

    // Unauthenticated denied.
    assert.equal((await post({ action: "push", operation: "status" })).status, 403);

    // Reject insecure endpoint.
    const bad = await post(
      {
        action: "push",
        operation: "subscribe",
        subscription: { endpoint: "http://localhost/push", keys: { p256dh: vapid.publicKey, auth: b64urlEncode(new Uint8Array(16)) } },
      },
      tokenA,
    );
    assert.equal(bad.status, 400);

    // Valid subscription for user-a.
    const ua = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    const p256dh = b64urlEncode(new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey)));
    const auth = b64urlEncode(crypto.getRandomValues(new Uint8Array(16)));
    const endpoint = "https://fcm.googleapis.com/fcm/send/unique-endpoint-a";
    const subRes = await post(
      { action: "push", operation: "subscribe", subscription: { endpoint, keys: { p256dh, auth } }, genericPreview: true },
      tokenA,
    );
    assert.equal(subRes.status, 200);

    const statusA = (await (await post({ action: "push", operation: "status" }, tokenA)).json()) as Record<string, unknown>;
    assert.equal(statusA.configured, true);
    assert.equal(statusA.subscriptionCount, 1);

    // user-b cannot see or unsubscribe user-a's subscription.
    const statusB = (await (await post({ action: "push", operation: "status" }, tokenB)).json()) as Record<string, unknown>;
    assert.equal(statusB.subscriptionCount, 0);
    await post({ action: "push", operation: "unsubscribe", endpoint }, tokenB);
    const stillA = (await (await post({ action: "push", operation: "status" }, tokenA)).json()) as Record<string, unknown>;
    assert.equal(stillA.subscriptionCount, 1);

    // user-a can toggle preference and unsubscribe cleanly.
    await post({ action: "push", operation: "preference", genericPreview: false }, tokenA);
    const prefA = (await (await post({ action: "push", operation: "status" }, tokenA)).json()) as Record<string, unknown>;
    assert.equal(prefA.genericPreview, false);
    await post({ action: "push", operation: "unsubscribe", endpoint }, tokenA);
    const afterA = (await (await post({ action: "push", operation: "status" }, tokenA)).json()) as Record<string, unknown>;
    assert.equal(afterA.subscriptionCount, 0);
  } finally {
    await mf.dispose();
  }
});
