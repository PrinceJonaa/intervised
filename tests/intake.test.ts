import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../src/catalog.ts";

test("D1 intake validates input, persists once, rejects conflicts and never returns messages", async (t) => {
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
  assert.equal((await mf.dispatchFetch(base + "/api/health")).status, 200);
  assert.equal((await mf.dispatchFetch(base + "/api/intake")).status, 405);
  assert.equal((await mf.dispatchFetch(base + "/api/admin")).status, 404);
  assert.equal((await post({}, "https://bad.example")).status, 403);
  for (const patch of [
    { name: " " },
    { email: "missing-domain" },
    { details: "Short" },
    { website: "spam" },
    { budget: 42 },
    { slug: "other" },
    { slug: "recording-session", revision: 1 },
    { details: "x".repeat(30000) },
  ]) {
    assert.equal(
      (await post(patch)).status,
      400,
      JSON.stringify(patch).slice(0, 70),
    );
  }
  assert.equal((await post({ revision: 2 })).status, 409);
  const responses = await Promise.all(
    Array.from({ length: 5 }, () => post().then((r) => r.text())),
  );
  assert.equal(new Set(responses).size, 1);
  assert.match(responses[0], /^\{"receipt":"IV-[A-F0-9]{12}"\}$/);
  assert.equal((await post({ name: "Changed" })).status, 409);
  assert.equal(
    await db.prepare("SELECT COUNT(*) FROM inquiries").first("COUNT(*)"),
    1,
  );
  assert.equal(catalog.length, 22);
  for (const service of catalog) {
    assert.equal(
      (
        await post({
          id: crypto.randomUUID().replaceAll("-", ""),
          slug: service.slug,
          revision: service.revision,
          schedule: service.model === "session" ? "Tomorrow" : "",
        })
      ).status,
      200,
    );
  }
  assert.equal(
    await db.prepare("SELECT COUNT(*) FROM inquiries").first("COUNT(*)"),
    catalog.length+1,
  );
});
