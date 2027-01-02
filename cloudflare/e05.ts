import { settle } from "./orders.ts";
import { displayCopy, hasPictogram } from "../src/editorialText.ts";
import type { Env } from "./worker.ts";
import { transition, squareMode } from "./commercial.ts";
import { type Deal, totals } from "../src/commercial.ts";
const reply = (status: number, body: object = {}) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const access = `SELECT g.*,c.snapshot FROM current_grants g JOIN commercial_current c USING(receipt)
JOIN member_sessions s ON s.principal=g.client JOIN studio_members m ON m.principal=s.principal
JOIN finance_access f ON f.principal=g.sponsor JOIN studio_owners o ON o.principal=f.principal JOIN studio_members a ON a.principal=o.principal
WHERE s.digest=? AND s.expires>unixepoch() AND m.active AND g.active AND g.recorded+2592000>unixepoch() AND f.active AND o.active AND a.active`;
export async function client(
  env: Env,
  digest: string,
  p: Record<string, string>,
) {
  const db = env.DB;
  if (p.action === "checkPayment") {
    const row = await db.prepare(access + " AND g.receipt=?").bind(digest, p.receipt).first();
    if (!row) return reply(403);
    const old: Deal = JSON.parse(String(row.snapshot));
    if (old.version !== Number(p.version)) return reply(409);
    let next: Deal;
    try {
      next = await transition(old, {step:"refreshPayment", number:p.number}, env);
    } catch {
      return reply(409, {error:"Payment could not be verified. Check your receipt or contact the studio before paying again."});
    }
    if (next !== old) {
      const payment = next.bills.find(b => b.number === p.number)!;
      const saved = await db.prepare(
        `INSERT INTO commercial_history(receipt,version,actor,action,snapshot,payment_id)
         SELECT receipt,?,sponsor,'square_refresh',?,? FROM (${access})
         WHERE receipt=? AND version=? AND client=? ON CONFLICT DO NOTHING RETURNING version`
      ).bind(next.version, JSON.stringify(next), old.bills.some(b => b.payment === payment.payment) ? null : payment.payment!,
        digest, next.receipt, Number(row.version), String(row.client)).first();
      if (!saved) return reply(409);
    }
  }
  if (["sign", "restore", "file", "reply"].includes(p.action)) {
    const row = await db
      .prepare(access + " AND g.receipt=?")
      .bind(digest, p.receipt)
      .first();
    if (!row) return reply(403);
    const d: Deal = JSON.parse(String(row.snapshot));
    if (p.action === "file") {
      const file = d.thread?.find((x) => x.version === Number(p.item))?.file;
      if (!file || !env.MEDIA) return reply(404);
      const obj = await env.MEDIA.get(file.key);
      if (!obj) return reply(404);
      return new Response(obj.body, {
        headers: {
          "Content-Type": file.mime,
          "Content-Disposition": "attachment",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (d.version !== Number(p.version) || d.cancelled) return reply(409);
    if (p.action === "reply") {
      if (
        !d.acceptance ||
        typeof p.evidence !== "string" ||
        !p.evidence.trim() ||
        p.evidence.length > 1200
      )
        return reply(400);
      (d.thread ??= []).push({
        by: "Client",
        version: d.version + 1,
        note: p.evidence.trim(),
      });
    } else if (p.action === "restore") {
      if (
        !d.handoff ||
        d.handoff.restore ||
        d.handoff.operator !== row.client ||
        typeof p.evidence !== "string" ||
        p.evidence.trim().length < 12 ||
        p.evidence.length > 1200
      )
        return reply(403);
      d.handoff.restore = p.evidence.trim();
    } else {
      if (d.acceptance || p.confirm !== "accept") return reply(409);
      d.acceptance =
        "Signed in client workspace · revision " +
        d.revision +
        " · " +
        row.client;
    }
    d.version++;
    const saved = await db
      .prepare(
        `INSERT INTO commercial_history(receipt,version,actor,action,snapshot) SELECT receipt,?,sponsor,?,? FROM (${access}) WHERE receipt=? AND version=? AND client=? ON CONFLICT DO NOTHING RETURNING version`,
      )
      .bind(
        d.version,
        p.action === "reply"
          ? "client_reply"
          : p.action === "sign"
            ? "client_signature"
            : "client_restore",
        JSON.stringify(d),
        digest,
        d.receipt,
        Number(row.version),
        String(row.client),
      )
      .first();
    if (!saved) return reply(409);
  }
  const [rows] = await db.batch([db.prepare(access).bind(digest)]);
  return reply(200, {
    agreements: rows.results.map((row) => {
      const d: Deal = JSON.parse(String(row.snapshot));
      const {
        receipt,
        scope,
        terms,
        total,
        deposit,
        start,
        end,
        version,
        revision,
      } = d;
      return {
        thread: d.thread?.map((x) => ({
          note: x.note,
          version: x.version,
          by: x.by,
          file: x.file ? { title: x.file.title } : undefined,
        })),
        allowance: d.allowance,
        used: d.used,
        ended: d.ended,
        changes: d.changes?.map(({ scope, kind, amount, units }) => ({
          scope,
          kind,
          amount,
          units,
        })),
        handoff: d.handoff,
        canRestore: d.handoff?.operator === row.client,
        receipt,
        scope,
        terms,
        total,
        deposit,
        start,
        end,
        version,
        revision,
        accepted: !!d.acceptance,
        cancelled: !!d.cancelled,
        projectStatus: d.closed
          ? "Closed"
          : d.verified
            ? "Verified"
            : d.delivery
              ? "Delivered"
              : d.blocked
                ? "Blocked"
                : d.started
                  ? "In progress"
                  : d.readiness
                    ? "Ready"
                    : undefined,
        delivered: !!d.delivery,
        net: totals(d).net,
        bills: d.bills.map((b) => ({
          number: b.number,
          due: b.due,
          amount: b.amount,
          paid: !!b.payment,
          refund: b.refund,
          environment: b.environment ?? "sandbox",
          url: d.cancelled || b.payment || b.closed || (b.environment ?? "sandbox") !== squareMode(env) ? undefined : b.url,
          receiptUrl: b.receiptUrl,
        })),
      };
    }),
  });
}
export async function webhook(req: Request, env: Env) {
  const {
    SQUARE_WEBHOOK_KEY: key,
    SQUARE_WEBHOOK_URL: url,
    SQUARE_MERCHANT: merchant,
    DB: db,
  } = env;
  if (
    req.method !== "POST" ||
    !key ||
    !url ||
    !merchant ||
    req.url !== url ||
    !url.startsWith("https://")
  )
    return reply(403);
  const signature = req.headers.get("x-square-hmacsha256-signature") || "";
  if (!/^[a-zA-Z0-9+/]{43}=$/.test(signature) || !req.body) return reply(403);
  const reader = req.body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let raw = "",
    size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 131072) return reply(413);
    raw += decoder.decode(value, { stream: true });
  }
  raw += decoder.decode();
  const encoder = new TextEncoder();
  const secret = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  if (
    !(await crypto.subtle.verify(
      "HMAC",
      secret,
      Uint8Array.from(atob(signature), (c) => c.charCodeAt(0)),
      encoder.encode(url + raw),
    ))
  )
    return reply(403);
  const e = JSON.parse(raw);
  if (
    e.merchant_id !== merchant ||
    typeof e.event_id !== "string" ||
    !e.event_id
  )
    return reply(403);
  if (
    ![
      "payment.updated",
      "payment.created",
      "refund.updated",
      "refund.created",
    ].includes(e.type)
  )
    return reply(200);
  if (
    await db
      .prepare("SELECT 1 FROM square_events WHERE event_id=?")
      .bind(e.event_id)
      .first()
  )
    return reply(200);
  const obj = e.data?.object,
    refund = e.type.startsWith("refund.");
  const payment = refund ? obj?.refund?.payment_id : obj?.payment?.id;
  if (!payment || (!refund && obj.payment.status !== "COMPLETED"))
    return reply(200);
  const order = refund ? obj.refund.order_id : obj.payment.order_id;
  if (await db.prepare("SELECT name FROM sqlite_master WHERE name='studio_orders'").first() && await settle(env,order,payment)) return reply(200);
  const row = await db
    .prepare(
      `SELECT c.snapshot,c.actor FROM commercial_current c,json_each(c.snapshot,'$.bills') b WHERE json_extract(b.value,'$.payment')=? OR json_extract(b.value,'$.order')=?`,
    )
    .bind(payment, order ?? null)
    .first();
  if (!row) return reply(200);
  const old: Deal = JSON.parse(String(row.snapshot)),
    bill = old.bills.find(
      (b) => b.payment === payment || (order && b.order === order),
    )!;
  const d = await transition(
    old,
    { step: "verify", payment, number: bill.number },
    env,
  );
  const writes = [];
  if (d !== old)
    writes.push(
      db
        .prepare(
          "INSERT INTO commercial_history(receipt,version,actor,action,snapshot,payment_id) VALUES(?,?,?,'square_webhook',?,?)",
        )
        .bind(
          d.receipt,
          d.version,
          String(row.actor),
          JSON.stringify(d),
          bill.payment ? null : payment,
        ),
    );
  writes.push(
    db
      .prepare(
        "INSERT INTO square_events(event_id,payment,receipt,version) VALUES(?,?,?,?)",
      )
      .bind(e.event_id, payment, d.receipt, d.version),
  );
  await db.batch(writes);
  return reply(200);
}
export async function published(req: Request, env: Env) {
  if (req.method !== "GET" || env.PREVIEW_RELEASES !== "enabled")
    return reply(404);
  const id = new URL(req.url).searchParams.get("image");
  if (!id) {
    const [rows] = await env.DB.batch([
      env.DB.prepare(
        "SELECT id,version,title,alt,placement,position FROM published_images ORDER BY placement,position",
      ),
    ]);
    const [posts] = await env.DB.batch([
      env.DB.prepare("SELECT * FROM released_posts ORDER BY slug"),
    ]);
    return reply(200, {
      posts: posts.results.map((r) => ({
        ...r,
        title: displayCopy(String(r.title)) || "Studio update",
        body: displayCopy(String(r.body)),
      })),
      images: rows.results.map((r) => ({
        ...r,
        title: displayCopy(String(r.title)) || "Studio photograph",
        alt:
          displayCopy(String(r.alt)) ||
          displayCopy(String(r.title)) ||
          "Studio photograph",
      })),
    });
  }
  if (!env.MEDIA) return reply(404);
  const row = await env.DB.prepare(
    "SELECT object_prefix FROM published_images WHERE id=?",
  )
    .bind(id)
    .first();
  const img = row && (await env.MEDIA.get(row.object_prefix + "preview"));
  return img
    ? new Response(img.body, {
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : reply(404);
}

// The Auth server verifies the token. Never accept locally decoded claims alone.
export async function supabaseIdentity(req: Request, env: Env) {
  const ref = env.AUTH_REF,
    key = env.AUTH_PUBLISHABLE;
  const jwt =
    req.headers
      .get("authorization")
      ?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1] ??
    req.headers
      .get("cookie")
      ?.match(
        /(?:^|;\s*)__Host-studio-assertion=([\w-]+\.[\w-]+\.[\w-]+)(?:;|$)/,
      )?.[1];
  if (!ref || !key || !jwt || !/^[a-z0-9]{20}$/.test(ref) || jwt.length > 8192)
    return reply(403);
  const issuer = "https://" + ref + ".supabase.co/auth/v1";
  const res = await fetch(issuer + "/user", {
    headers: { apikey: key, Authorization: "Bearer " + jwt },
    redirect: "manual",
  });
  if (!res.ok) return reply(403);
  const user = await res.json();
  let claims: Record<string, unknown>;
  try {
    const raw = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = raw.padEnd(Math.ceil(raw.length / 4) * 4, "=");
    claims = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(padded), (c) => c.charCodeAt(0)),
      ),
    );
  } catch {
    return reply(403);
  }
  if (!claims || typeof claims !== "object") return reply(403);
  const exp = claims.exp;
  const hasTotp =
    claims.amr === undefined ||
    (Array.isArray(claims.amr) &&
      claims.amr.some(
        (entry) =>
          entry &&
          typeof entry === "object" &&
          (entry as { method?: unknown }).method === "totp",
      ));
  if (
    !user.id ||
    claims.iss !== issuer ||
    claims.sub !== user.id ||
    claims.aud !== "authenticated" ||
    claims.role !== "authenticated" ||
    claims.aal !== "aal2" ||
    !hasTotp ||
    typeof exp !== "number" ||
    !Number.isSafeInteger(exp) ||
    exp <= Date.now() / 1000 ||
    user.is_anonymous ||
    !claims.session_id
  )
    return reply(403);
  const digest = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(jwt)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  const [, added] = await env.DB.batch([
    env.DB.prepare("DELETE FROM used_assertions WHERE expires<=unixepoch()"),
    env.DB.prepare(
      "INSERT INTO used_assertions VALUES(?,?) ON CONFLICT DO NOTHING RETURNING digest",
    ).bind(digest, exp),
  ]);
  return added.results.length
    ? reply(200, { principal: user.id, mfa: true, expires: exp })
    : reply(403);
}

export async function content(
  env: Env,
  digest: string,
  gate: string,
  p: Record<string, string>,
) {
  const db = env.DB;
  if (p.step !== "list") {
    if (
      !/^[a-z0-9-]{1,70}$/.test(p.slug || "") ||
      !Number.isSafeInteger(p.version)
    )
      return reply(400);
    const old = await db
      .prepare("SELECT * FROM content_head WHERE slug=?")
      .bind(p.slug)
      .first();
    if ((old?.version ?? 0) !== Number(p.version)) return reply(409);
    const next = Number(p.version) + 1;
    let live = old?.live ?? null,
      source: Record<string, unknown> = p;
    if (p.step === "publish") {
      if (
        env.PREVIEW_RELEASES !== "enabled" ||
        old?.operation !== "draft" ||
        p.clearance !== "confirmed"
      )
        return reply(403);
      live = next;
      source = old;
    } else if (p.step === "rollback") {
      if (!old || !live) return reply(409);
      const previous = await db
        .prepare("SELECT live FROM content_versions WHERE slug=? AND version=?")
        .bind(p.slug, Number(live) - 1)
        .first();
      live = previous?.live ?? null;
      source = old;
    } else if (p.step !== "draft") return reply(400);
    const { kind, title, body } = source;
    if (p.step !== "rollback" && (hasPictogram(title) || hasPictogram(body)))
      return reply(400);
    if (
      typeof kind !== "string" ||
      ![
        "Photo",
        "Beat",
        "Release",
        "Video",
        "Product",
        "Service",
        "Case study",
        "Post",
        "Research",
        "Project",
      ].includes(kind) ||
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 150 ||
      typeof body !== "string" ||
      !body.trim() ||
      body.length > 6000
    )
      return reply(400);
    const saved = await db
      .prepare(
        `INSERT INTO content_versions(slug,version,kind,title,body,operation,live,actor) SELECT ?,?,?,?,?,?,?,principal FROM (${gate}) WHERE true ON CONFLICT DO NOTHING RETURNING version`,
      )
      .bind(
        p.slug,
        next,
        kind,
        title,
        body,
        p.step,
        live === null ? null : Number(live),
        digest,
      )
      .first();
    if (!saved) return reply(409);
  }
  const [rows] = await db.batch([
    db
      .prepare(
        `SELECT slug,version,kind,title,body,operation,live FROM content_head WHERE EXISTS(${gate}) ORDER BY recorded DESC,slug`,
      )
      .bind(digest),
  ]);
  return reply(200, {
    items: rows.results,
    enabled: env.PREVIEW_RELEASES === "enabled",
  });
}
