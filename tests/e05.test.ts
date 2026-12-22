import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Miniflare } from "miniflare";
import { balances, type Deal } from "../src/commercial.ts";
import { transition } from "../cloudflare/commercial.ts";
import type { Env } from "../cloudflare/worker.ts";
const receipt = "TEST-1234567890";
const quote: Deal = {
  version: 1,
  revision: 1,
  receipt,
  total: 45000,
  deposit: 25000,
  terms: "Refund on cancellation",
  scope: "Mix",
  allowance: 1,
  bills: [],
};
test("A04 and W03–06 preserve scope, allocation limits and evidence", async () => {
  let d: Deal = {
    ...quote,
    acceptance: "signed",
    bills: [
      {
        number: "i",
        amount: 25000,
        payment: "paid",
        refund: 0,
        due: "2027-01-01",
      },
    ],
  };
  const run = (p: Record<string, string>) => transition(d, p, {} as Env);
  assert.equal(balances(d).remaining, 20000);
  assert.equal(balances(d).earned, null);
  const use = {
    step: "change",
    kind: "Use",
    units: "1",
    approval: "one",
    scope: "hour",
  };
  d = await run(use);
  await assert.rejects(run({ ...use, approval: "two" }), /allowance/);
  d = await run({
    ...use,
    kind: "Extra",
    approval: "signed extra",
    amount: "25",
  });
  assert.equal(d.total, 47500);
  assert.equal(d.revision, 2);
  const entry = {
    step: "entry",
    category: "Restricted",
    amount: "100",
    reference: "r1",
    evidence: "terms",
  };
  d = await run(entry);
  await assert.rejects(run(entry), /duplicate/);
  d = await run({ ...entry, category: "Compensation due", reference: "c1" });
  await assert.rejects(
    run({ ...entry, category: "Reserve proposal", reference: "rs" }),
    /exceeds/,
  );
  for (const category of ["Gift", "Discount", "Investment", "Training"])
    d = await run({ ...entry, category, reference: category });
  assert.equal(balances(d).available, 5000);
  const res = {
    step: "resource",
    dependency: "Camera access",
    evidence: "signed",
    reference: "kit",
    state: "Used",
  };
  await assert.rejects(run(res));
  for (const state of ["Offered", "Received", "Used"])
    d = await run({ ...res, state });
  d = await run({ ...use, kind: "End", approval: "end" });
  await assert.rejects(run({ ...use, approval: "new" }));
  assert.equal(balances(d).owed, 10000);
});
test("A05, A08, W01 sandbox MFA, scoped signing, signed payment and refund replay", async (t) => {
  const origin = "https://www.intervised.com",
    url = origin + "/api/square",
    ref = "x".repeat(20);
  let refund = 0,
    amount = 25000;
  const mf = new Miniflare({
    modules: true,
    compatibilityDate: "2026-06-01",
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
    bindings: {
      AUTH_REF: ref,
      AUTH_PUBLISHABLE: "fixture",
      SQUARE_WEBHOOK_URL: url,
      SQUARE_WEBHOOK_KEY: "test-only",
      SQUARE_LOCATION: "loc",
      SQUARE_MERCHANT: "merchant",
      SQUARE_SANDBOX_TOKEN: "test",
    },
    outboundService: async (req: { url: string }) => {
      if (req.url === "https://" + ref + ".supabase.co/auth/v1/user")
        return Response.json({ id: "client" });
      if (req.url === "https://connect.squareupsandbox.com/v2/payments/pay")
        return Response.json({
          payment: {
            id: "pay",
            status: "COMPLETED",
            order_id: "order",
            location_id: "loc",
            amount_money: { amount, currency: "USD" },
            refunded_money: { amount: refund, currency: "USD" },
          },
        });
      return new Response(null, { status: 403 });
    },
  });
  t.after(() => mf.dispose());
  const db = await mf.getD1Database("DB");
  await db.batch(
    readFileSync("cloudflare/inquiries.sql", "utf8")
      .split(";")
      .filter((s) => s.trim())
      .map((s) => db.prepare(s)),
  );
  for (const sql of [
    "INSERT INTO studio_members VALUES ('owner',1),('client',1)",
    "INSERT INTO studio_owners VALUES ('owner',1)",
    "INSERT INTO finance_access VALUES ('owner',1)",
  ])
    await db.prepare(sql).run();
  await db
    .prepare(
      "INSERT INTO inquiries(id,digest,receipt,service,revision,name,email,details) VALUES(?,?,?,'mix',0,'A','a@example.invalid','scope')",
    )
    .bind("a".repeat(32), "b".repeat(64), receipt)
    .run();
  const save = (d: Deal) =>
    db
      .prepare(
        "INSERT INTO commercial_history(receipt,version,actor,action,snapshot) VALUES(?,?,'owner','fixture',?)",
      )
      .bind(receipt, d.version, JSON.stringify(d))
      .run();
  await save(quote);
  await db
    .prepare(
      "INSERT INTO client_grants(receipt,version,client,sponsor,active) VALUES(?,1,'client','owner',1)",
    )
    .bind(receipt)
    .run();
  const session = (
    cookie: string,
    data: object,
    extraHeaders: Record<string, string> = {},
  ) =>
    mf.dispatchFetch(origin + "/api/session", {
      method: "POST",
      headers: {
        origin,
        cookie,
        "content-type": "application/json",
        ...extraHeaders,
      },
      body: JSON.stringify(data),
    });
  const claims = {
    iss: "https://" + ref + ".supabase.co/auth/v1",
    sub: "client",
    aal: "aal2",
    amr: [{ method: "password" }, { method: "totp" }],
    aud: "authenticated",
    role: "authenticated",
    session_id: "s",
    exp: Math.floor(Date.now() / 1000) + 300,
  };
  const makeJwt = (extra: object = {}) =>
    "x." +
    Buffer.from(JSON.stringify({ ...claims, ...extra })).toString("base64url") +
    ".x";
  const login = (extra: object = {}) =>
    session("__Host-studio-assertion=" + makeJwt(extra), {
      action: "exchange",
    });
  for (const bad of [
    { iss: "other" },
    { aud: "other" },
    { aal: "aal1" },
    { amr: [{ method: "sms" }] },
    { exp: 0 },
  ])
    assert.equal((await login(bad)).status, 403);
  assert.equal(
    (
      await session("__Host-studio-assertion=a.!!!.c", {
        action: "exchange",
      })
    ).status,
    403,
  );
  // Bearer header exchange (regression check for double-escaped regex).
  const bearerRes = await session(
    "",
    { action: "exchange" },
    {
      authorization: "Bearer " + makeJwt({ session_id: "bearer-1" }),
      "content-type": "application/json; charset=utf-8",
    },
  );
  assert.equal(bearerRes.status, 200);
  const bearerCookie = bearerRes.headers.get("set-cookie")!.split(";")[0];
  await session(bearerCookie, { action: "logout" });
  const result = await login();
  assert.equal(result.status, 200);
  assert.equal((await login()).status, 403);
  const cookie = result.headers.get("set-cookie")!.split(";")[0];
  const sign = { action: "sign", receipt, version: 1, confirm: "accept" };
  assert.equal((await session(cookie, sign)).status, 200);
  assert.equal((await session(cookie, sign)).status, 409);
  await save({
    ...quote,
    version: 3,
    acceptance: "signed",
    bills: [
      {
        number: "i",
        amount: 25000,
        due: "2027-01-01",
        refund: 0,
        order: "order",
      },
    ],
  });
  const notify = (id: string, key = "test-only") => {
    const body = JSON.stringify({
      event_id: id,
      type: refund ? "refund.updated" : "payment.updated",
      merchant_id: "merchant",
      data: {
        object: refund
          ? { refund: { payment_id: "pay" } }
          : { payment: { status: "COMPLETED", order_id: "order", id: "pay" } },
      },
    });
    return mf.dispatchFetch(url, {
      method: "POST",
      headers: {
        "x-square-hmacsha256-signature": createHmac("sha256", key)
          .update(url + body)
          .digest("base64"),
      },
      body,
    });
  };
  assert.equal((await notify("x", "wrong")).status, 403);
  amount = 1;
  assert.equal((await notify("x")).status, 503);
  amount = 25000;
  for (const id of ["x", "x", "y"])
    assert.equal((await notify(id)).status, 200);
  refund = 1000;
  assert.equal((await notify("z")).status, 200);
  const row = await db.prepare("SELECT * FROM commercial_current").first();
  assert.equal(row!.version, 5);
  assert.equal(JSON.parse(String(row!.snapshot)).bills[0].refund, 1000);
  await db
    .prepare("INSERT INTO member_sessions VALUES(?,'client',unixepoch()+100)")
    .bind(createHash("sha256").update("other").digest("hex"))
    .run();
  await session(cookie, { action: "revokeSessions" });
  assert.equal(await db.prepare("SELECT 1 FROM member_sessions").first(), null);
});
test("Close a link against its precise order before cancellation", async () => {
  const d: Deal = {
    ...quote,
    acceptance: "signed",
    bills: [
      {
        number: "i",
        amount: 25000,
        refund: 0,
        due: "2027-01-01",
        order: "o",
        linkId: "l",
        url: "https://example.invalid",
      },
    ],
  };
  const env = {} as Env;
  await assert.rejects(
    transition(d, { step: "cancel", reason: "client request" }, env),
  );
  const done = await transition(
    d,
    { step: "closeLink", number: "i" },
    env,
    async (_env, path, _body, remove) => {
      assert.equal(remove, true);
      assert.equal(path, "online-checkout/payment-links/l");
      return { id: "l", cancelled_order_id: "o" };
    },
  );
  assert.equal(done.bills[0].url, undefined);
  assert.ok(
    (await transition(done, { step: "cancel", reason: "client request" }, env))
      .cancelled,
  );
});
