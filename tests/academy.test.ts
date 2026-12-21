import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { Miniflare } from "miniflare";
import {
  advance,
  questions,
  type Fields,
  type Project,
} from "../src/academy.ts";
const values = (step: string, extra: Fields = {}) => ({
  ...Object.fromEntries(
    Object.entries(questions[step]).map(([k, v]) => [
      k,
      v[0] || (k.endsWith(" minutes") ? "Unknown" : "Recorded evidence"),
    ]),
  ),
  ...extra,
});
test("A01 A03 R02 R03 R04 · scoped evidence, six readiness checks and capacity", () => {
  const ok = values("Check");
  for (const k in ok) if (ok[k] === "Unknown") ok[k] = "Satisfied";
  assert.equal(advance("Accepted", "Check", ok, false, false), "Ready");
  for (const k in ok)
    if (ok[k] === "Satisfied")
      assert.equal(
        advance("Accepted", "Check", { ...ok, [k]: "Unknown" }, false, false),
        "Blocked",
      );
  assert.throws(() =>
    advance("Accepted", "Start", values("Start"), false, false),
  );
  assert.throws(() =>
    advance(
      "Proposed",
      "Accept",
      values("Accept", {
        "Available hours": "3",
        "Already committed hours": "2",
        "Hours needed": "2",
      }),
      false,
      false,
    ),
  );
  assert.throws(() =>
    advance("Delivered", "Verify", values("Verify"), false, false),
  );
  assert.throws(() =>
    advance(
      "Working",
      "Deliver",
      values("Deliver", { "Delivery receipt": "" }),
      false,
      false,
    ),
  );
});
test("A03 A05 A07 A09 A10 R02 R06 W06 · real Worker, consent, project isolation, review, expiry and revocation", async () => {
  const mf = new Miniflare({
    modules: true,
    compatibilityDate: "2026-06-01",
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
  });
  try {
    const db = await mf.getD1Database("DB");
    await db.batch(
      readFileSync("cloudflare/inquiries.sql", "utf8")
        .split(";")
        .filter((s) => s.trim())
        .map((s) => db.prepare(s)),
    );
    const tokens: Fields = {};
    for (const user of ["lead", "member", "outside"]) {
      tokens[user] = randomBytes(32).toString("hex");
      await db
        .prepare("INSERT INTO studio_members VALUES (?,1)")
        .bind(user)
        .run();
      await db
        .prepare("INSERT INTO member_sessions VALUES(?,?,unixepoch()+600)")
        .bind(createHash("sha256").update(tokens[user]).digest("hex"), user)
        .run();
    }
    await db
      .prepare(
        "INSERT INTO assignment_grants VALUES ('lead','member','Artist'),('lead','outside','Other')",
      )
      .run();
    const origin = "https://www.intervised.com";
    let p: Project | undefined;
    async function call(
      user: string,
      step?: string,
      extra: Fields = {},
      status = 200,
    ) {
      const res = await mf.dispatchFetch(origin + "/api/session", {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/json",
          cookie: "__Host-review=" + tokens[user],
        },
        body: JSON.stringify({
          action: "academy",
          step,
          data: step ? values(step, extra) : {},
          label: "Artist",
          id: p?.id,
          version: p?.version,
        }),
      });
      const body = await res.text();
      assert.equal(res.status, status, step + " " + body.slice(0, 100));
      if (res.ok) {
        const list = JSON.parse(body).projects as Project[];
        if (user === "outside") assert.equal(list.length, 0);
        else p = list[0];
      }
    }
    await call("lead", "Propose");
    await call("outside");
    await call("outside", "Accept", {}, 403);
    await call("member", "Clarify");
    await call("lead", "Answer");
    const before = p!;
    await call("member", "Accept", {
      "Available hours": "4",
      "Already committed hours": "1",
      "Hours needed": "2",
    });
    const now = p!;
    p = before;
    await call("member", "Decline", {}, 409);
    p = now;
    await call("member", "Check");
    assert.equal(p!.phase, "Blocked");
    await call("member", "Resource", { State: "Used" });
    assert.equal(p!.phase, "Blocked");
    const ready = values("Check");
    for (const k in ready) if (ready[k] === "Unknown") ready[k] = "Satisfied";
    await call("member", "Check", ready);
    await call("member", "Start");
    const metrics = { Baseline: "3", "Observed value": "2" };
    await call("member", "Experiment", metrics, 409);
    const grant = { "Lifetime in hours": "1", "Run limit": "1" };
    await call("lead", "Grant", grant);
    await db
      .prepare(
        "UPDATE academy_events SET expires=unixepoch()-1 WHERE step='Grant'",
      )
      .run();
    await call("member", "Experiment", metrics, 409);
    await call("lead", "Grant", grant);
    await call("member", "Experiment", metrics);
    await call("member", "Experiment", metrics, 409);
    await call("lead", "Review", { "Experiment revision": "1" }, 409);
    const original = { "Experiment revision": String(p!.version) };
    await call("member", "Reuse", original, 409);
    await call("lead", "Review", { ...original, Finding: "Candidate" });
    await call("member", "Reuse", original);
    await call("lead", "Reuse", { ...original, "Use or restore": "Restore" });
    await call("lead", "Review", { ...original, Finding: "Correct" });
    await call("member", "Reuse", original, 409);
    await call("member", "Deliver");
    await call("lead", "Revise");
    await call("member", "Check", ready);
    await call("member", "Start");
    await call("member", "Deliver");
    await call("member", "Verify", {}, 400);
    await call("lead", "Verify");
    assert.equal(p!.consent, false);
    await call("lead", "Credit", {}, 400);
    await call("member", "Credit");
    await call("lead", "Close");
    assert.equal(p!.consent, true);
    await call("member", "Withdraw");
    assert.equal(p!.consent, false);
    assert.equal(p!.phase, "Closed");
    await db
      .prepare("DELETE FROM assignment_grants WHERE member='member'")
      .run();
    await call("member", "Credit", {}, 403);
    await call("member", undefined, {}, 403);
  } finally {
    await mf.dispose();
  }
});
