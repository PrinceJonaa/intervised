import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

test("Private review authorization and stale writes", async (t) => {
  const mf = new Miniflare({
    modules: true,
    compatibilityDate: "2026-06-01",
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
  });
  t.after(() => mf.dispose());
  const db = await mf.getD1Database("DB");
  await db.batch(
    readFileSync("cloudflare/inquiries.sql", "utf8")
      .split(";")
      .filter((s) => s.trim())
      .map((s) => db.prepare(s)),
  );
  const base = "https://www.intervised.com";
  const payload = {
    id: crypto.randomUUID().replaceAll("-", ""),
    slug: "custom",
    revision: 0,
    name: "Fixture",
    email: "fixture@example.invalid",
    details: "A non-production test.",
  };
  const post = (patch: object = {}, origin = base) =>
    mf.dispatchFetch(base + "/api/intake", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, ...patch }),
    });
  const result = await post({
    slug: "contact",
    details: "Academy review request — Web / Test a layout",
  });
  const { receipt } = (await result.json()) as { receipt: string };
  await post({ slug: "contact", id: crypto.randomUUID().replaceAll("-", "") });
  const token = "a".repeat(64);
  const digest = Buffer.from(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
  ).toString("hex");
  const list = { action: "list" };
  const review = (body: object, cookie = token, origin = base) =>
    mf.dispatchFetch(base + "/api/reviews", {
      method: "POST",
      headers: {
        origin,
        cookie: "__Host-review=" + cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  assert.equal((await review(list)).status, 403);
  await db.prepare("INSERT INTO academy_reviewers VALUES ('tester',1)").run();
  await db
    .prepare("INSERT INTO review_sessions VALUES (?, 'tester',unixepoch()+600)")
    .bind(digest)
    .run();
  assert.equal((await review(list, "b".repeat(64))).status, 403);
  assert.equal((await review(list, token, "https://example.org")).status, 403);
  const queue = (await (await review(list)).json()) as { items: object[] };
  assert.equal(queue.items.length, 1);
  assert.ok(!JSON.stringify(queue).includes(payload.email));
  const action = {
    action: "decide",
    receipt,
    version: 0,
    decision: "revision",
    reasoning: "Missing mobile test evidence",
  };
  assert.equal((await review(action)).status, 200);
  assert.equal((await review(action)).status, 409);
  assert.equal(
    (
      await review({
        ...action,
        version: 1,
        decision: "recognized",
        reasoning: "Keyboard path verified at 320px",
      })
    ).status,
    200,
  );
  assert.equal(
    (await db.prepare("SELECT count(*) n FROM review_events").first())?.n,
    2,
  );
  await db.prepare("UPDATE academy_reviewers SET active=0").run();
  assert.equal((await review(list)).status, 403);
  assert.equal((await review({ ...action, version: 2 })).status, 403);
});
