import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare } from "miniflare";
import {
  INITIAL_E11_CATALOG,
  calculateQuote,
  evaluateAfterpay,
  formatNy,
  isNyQuietHours,
  nyLocalToUtcIso,
  summarizeLedger,
} from "../src/e11.ts";

test("E11.01 catalog pricing, bundle override, 50/100 schedule, and Afterpay rules", () => {
  const single2h = calculateQuote({
    catalog: INITIAL_E11_CATALOG,
    selectedSlugs: ["recording-2h", "mix-master-addon"],
    schedule: "deposit_50",
  });
  assert.equal(single2h.totalCents, 10000);
  assert.equal(single2h.depositPct, 50);
  assert.equal(single2h.depositCents, 5000);
  assert.equal(single2h.balanceDueCents, 5000);
  assert.equal(single2h.afterpay.eligible, false);

  // Promotional bundle overrides recording + mix/master + beat license line items.
  const bundle = calculateQuote({
    catalog: INITIAL_E11_CATALOG,
    selectedSlugs: ["recording-2h", "mix-master-addon", "beat-license-addon", "stems-addon"],
    bundleSlug: "complete-song-package",
    schedule: "full_100",
    merchantAfterpayEligible: true,
  });
  assert.equal(bundle.bundleApplied, "complete-song-package");
  assert.equal(bundle.totalCents, 11500); // $100 bundle + $15 stems (not overridden)
  assert.equal(bundle.depositPct, 100);
  assert.equal(bundle.depositCents, 11500);
  assert.equal(bundle.balanceDueCents, 0);
  assert.equal(bundle.hasDraftItems, true);
  assert.equal(bundle.afterpay.eligible, true);
  assert.equal(bundle.afterpay.estimatedMerchantFeeCents, Math.round(11500 * 0.06) + 30);

  // Afterpay denied on 50% deposit even if merchant eligible.
  const depositAfterpay = evaluateAfterpay(10000, "deposit_50", true);
  assert.equal(depositAfterpay.eligible, false);

  // Quote-only detection.
  const quoteOnly = calculateQuote({
    catalog: INITIAL_E11_CATALOG,
    selectedSlugs: ["custom-software"],
    schedule: "deposit_50",
  });
  assert.equal(quoteOnly.quoteOnly, true);
  assert.equal(quoteOnly.totalCents, 0);
});

test("E11.02 America/New_York DST conversion and E11.08 quiet hours", () => {
  // Winter EST (UTC-5)
  const est = nyLocalToUtcIso("2027-01-15", "14:00");
  assert.equal(est, "2027-01-15T19:00:00.000Z");
  assert.match(formatNy(est), /EST/);

  // Summer EDT (UTC-4)
  const edt = nyLocalToUtcIso("2027-07-15", "14:00");
  assert.equal(edt, "2027-07-15T18:00:00.000Z");
  assert.match(formatNy(edt), /EDT/);

  // Quiet hours in ET (21:00–08:00)
  assert.equal(isNyQuietHours(nyLocalToUtcIso("2027-01-15", "22:00")), true);
  assert.equal(isNyQuietHours(nyLocalToUtcIso("2027-01-15", "06:30")), true);
  assert.equal(isNyQuietHours(nyLocalToUtcIso("2027-01-15", "13:00")), false);
});

test("E11.07 finance ledger strictly separates categories", () => {
  const s = summarizeLedger([
    { division: "Audio", category: "cash_collected", amountCents: 10000 },
    { division: "Audio", category: "earned_revenue", amountCents: 8000 },
    { division: "Audio", category: "refund", amountCents: 2000 },
    { division: "Audio", category: "direct_cost", amountCents: 1500 },
    { division: "Audio", category: "compensation_due", amountCents: 2500 },
    { division: "Audio", category: "proposed_allocation", amountCents: 1000 },
  ]);
  assert.equal(s.overall.cashCollected, 10000);
  assert.equal(s.overall.netCash, 8000);
  assert.equal(s.overall.earnedRevenue, 8000);
  assert.equal(s.overall.netOperatingEstimate, 8000 - 2000 - 1500 - 2500);
  assert.equal(s.overall.proposedAllocations, 1000);
  assert.match(s.disclaimer, /Not certified profit/i);
});

test("E11 Worker end-to-end: catalog, concurrent booking guard, clients, finance gate, agreements, billing, quiet-hours, proposals, cross-client denial", async () => {
  const mf = new Miniflare({
    modules: true,
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
    compatibilityDate: "2026-06-01",
    bindings: { E11_SELF_SERVICE_HOLDS: "true" },
    serviceBindings: {
      IDENTITY: async (req: Request) => {
        const who = req.headers.get("cookie")?.match(/who=([a-z0-9-]+)/)?.[1] ?? "";
        return who
          ? Response.json({ principal: who, mfa: true, expires: Math.floor(Date.now() / 1000) + 900 })
          : new Response(null, { status: 403 });
      },
    },
  });
  try {
    const db = await mf.getD1Database("DB");
    const schema = readFileSync("cloudflare/inquiries.sql", "utf8")
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const stmt of schema) await db.prepare(stmt).run();

    // Seed: owner-only (NO finance_access), finance-owner, client-a, client-b.
    await db.prepare("INSERT INTO studio_members VALUES('owner-only',1),('owner-fin',1),('client-a',1),('client-b',1)").run();
    await db.prepare("INSERT INTO studio_owners VALUES('owner-only',1),('owner-fin',1)").run();
    await db.prepare("INSERT INTO finance_access VALUES('owner-fin',1)").run();

    const origin = "https://www.intervised.com";
    const signIn = async (who: string) => {
      const r = await mf.dispatchFetch(origin + "/api/session", {
        method: "POST",
        headers: { origin, "content-type": "application/json", cookie: "who=" + who },
        body: JSON.stringify({ action: "exchange" }),
      });
      assert.equal(r.status, 200);
      return r.headers.get("set-cookie")!.split(";")[0];
    };

    const call = (cookie: string, body: object) =>
      mf.dispatchFetch(origin + "/api/session", {
        method: "POST",
        headers: { origin, "content-type": "application/json", cookie },
        body: JSON.stringify(body),
      });

    const ownerOnlyCookie = await signIn("owner-only");
    const ownerFinCookie = await signIn("owner-fin");
    const clientACookie = await signIn("client-a");
    const clientBCookie = await signIn("client-b");

    // 1. Public catalog excludes drafts.
    const catRes = await mf.dispatchFetch(origin + "/api/catalog");
    assert.equal(catRes.status, 200);
    const catData = (await catRes.json()) as { items: { slug: string; state: string }[] };
    assert.ok(catData.items.some((i) => i.slug === "complete-song-package"));
    assert.ok(!catData.items.some((i) => i.slug === "beat-license-addon"));

    // 2. Public server-side quote matches $100 bundle override.
    const qRes = await mf.dispatchFetch(origin + "/api/quote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        selectedSlugs: ["recording-2h", "mix-master-addon"],
        bundleSlug: "complete-song-package",
        schedule: "full_100",
      }),
    });
    assert.equal(qRes.status, 200);
    const qData = (await qRes.json()) as { totalCents: number; depositPct: number };
    assert.equal(qData.totalCents, 10000);
    assert.equal(qData.depositPct, 100);

    // 3. Atomic concurrent double-booking prevention (including 15m buffer).
    const startUtc = "2027-02-01T19:00:00.000Z";
    const endUtc = "2027-02-01T21:00:00.000Z";
    const [b1, b2] = await Promise.all([
      call(ownerOnlyCookie, { action: "e11", operation: "bookingCreate", title: "Session 1", resource: "studio-a", kind: "manual", startUtc, endUtc, bufferMin: 15 }),
      call(ownerOnlyCookie, { action: "e11", operation: "bookingCreate", title: "Session 2", resource: "studio-a", kind: "manual", startUtc, endUtc, bufferMin: 15 }),
    ]);
    assert.deepEqual([b1.status, b2.status].sort(), [200, 409]);

    // Buffer overlap check: 21:05Z overlaps the 15-minute teardown buffer after 21:00Z!
    const bufRes = await call(ownerOnlyCookie, {
      action: "e11",
      operation: "bookingCreate",
      title: "Buffer clash",
      resource: "studio-a",
      kind: "manual",
      startUtc: "2027-02-01T21:05:00.000Z",
      endUtc: "2027-02-01T22:05:00.000Z",
      bufferMin: 15,
    });
    assert.equal(bufRes.status, 409);

    // Public availability returns open/busy windows without leaking titles.
    const avRes = await mf.dispatchFetch(origin + "/api/availability?resource=studio-a&date=2027-02-01&duration=120");
    assert.equal(avRes.status, 200);
    const avText = await avRes.text();
    assert.ok(!avText.includes("Session 1") && !avText.includes("Session 2"));

    // 4. Independent finance gate: owner WITHOUT finance_access gets 403 on agreements & finance!
    assert.equal((await call(ownerOnlyCookie, { action: "e11", operation: "agreementsList" })).status, 403);
    assert.equal((await call(ownerOnlyCookie, { action: "e11", operation: "financeSummary" })).status, 403);

    // 5. Client creation, reviewed merge, and cross-client denial.
    const c1 = (await (await call(ownerFinCookie, { action: "e11", operation: "clientSave", displayName: "Artist A", email: "a@example.org", principal: "client-a", consentUpdates: false })).json()) as { client: { id: string } };
    const cDup = (await (await call(ownerFinCookie, { action: "e11", operation: "clientSave", displayName: "Artist A Dup", email: "a@example.org" })).json()) as { client: { id: string } };
    const mergeRes = await call(ownerFinCookie, { action: "e11", operation: "clientMerge", sourceId: cDup.client.id, targetId: c1.client.id });
    assert.equal(mergeRes.status, 200);

    // Only a linked client can hold, preview and release their own slot.
    const status = async (cookie: string) => (await (await call(cookie, {action:"e11ClientHoldStatus"})).json()) as {enabled:boolean; booking:{id:string}|null};
    assert.equal((await status("")).enabled, false);
    assert.equal((await status(clientBCookie)).enabled, false);
    assert.equal((await status(clientACookie)).enabled, true);
    const future = new Date(Date.now() + 5 * 86400000);
    while ([0,6].includes(future.getUTCDay())) future.setUTCDate(future.getUTCDate()+1);
    const day=future.toISOString().slice(0,10);
    const input = {action:"e11ClientHold", serviceSlug:"recording-2h", startUtc:nyLocalToUtcIso(day,"10:00")};
    assert.equal((await call(clientACookie,input)).status, 200);
    assert.equal((await call(clientACookie,input)).status, 409);
    const held = (await status(clientACookie)).booking!;
    const preview = {action:"e11ClientCheckoutPreview", id:held.id, schedule:"deposit_50"};
    assert.equal((await call(clientBCookie,preview)).status,409);
    const estimate = await (await call(clientACookie,preview)).json() as {dueCents:number;checkoutEnabled:boolean};
    assert.equal(estimate.dueCents,4000);
    assert.equal(estimate.checkoutEnabled,false);
    const release = {action:"e11ClientReleaseHold",id:held.id};
    assert.equal((await call(clientBCookie,release)).status,409);
    assert.equal((await call(clientACookie,release)).status,200);
    assert.equal((await status(clientACookie)).booking,null);

    // 6. Agreement creation rejects 25% deposit and Afterpay on 50%, preserves versions on change order.
    assert.equal((await call(ownerFinCookie, { action: "e11", operation: "agreementCreate", division: "Audio", clientId: c1.client.id, selectedSlugs: ["recording-2h"], schedule: "deposit_50", depositPct: 25 })).status, 400);
    assert.equal((await call(ownerFinCookie, { action: "e11", operation: "agreementCreate", division: "Audio", clientId: c1.client.id, selectedSlugs: ["recording-2h"], schedule: "deposit_50", paymentMethod: "afterpay" })).status, 400);

    const agRes = await call(ownerFinCookie, { action: "e11", operation: "agreementCreate", division: "Audio", clientId: c1.client.id, selectedSlugs: ["recording-2h", "mix-master-addon"], bundleSlug: "complete-song-package", schedule: "deposit_50" });
    assert.equal(agRes.status, 200);
    const ag = (await agRes.json()) as { id: string; version: number; totalCents: number; depositCents: number };
    assert.equal(ag.totalCents, 10000);
    assert.equal(ag.depositCents, 5000);

    const accRes = await call(ownerFinCookie, { action: "e11", operation: "agreementAccept", id: ag.id, version: ag.version, evidence: "Signed PDF rev 1" });
    assert.equal(accRes.status, 200);
    const coRes = await call(ownerFinCookie, { action: "e11", operation: "agreementChangeOrder", id: ag.id, version: 2, deltaCents: 2000, reason: "Add alternate radio mix" });
    assert.equal(coRes.status, 200);
    assert.equal(((await coRes.json()) as { totalCents: number }).totalCents, 12000);

    // Cross-client portal check: client-a sees agreement; client-b sees NONE.
    const aPortal = (await (await call(clientACookie, { action: "e11Client" })).json()) as { agreements: unknown[] };
    const bPortal = (await (await call(clientBCookie, { action: "e11Client" })).json()) as { agreements: unknown[] };
    assert.equal(aPortal.agreements.length, 1);
    assert.equal(bPortal.agreements.length, 0);

    // 7. Manual payment duplicate reference rejected.
    const p1 = await call(ownerFinCookie, { action: "e11", operation: "manualPaymentRecord", agreementId: ag.id, method: "cash", status: "collected", amountCents: 5000, reference: "CASH-001", evidence: "Signed cash receipt" });
    assert.equal(p1.status, 200);
    const pDup = await call(ownerFinCookie, { action: "e11", operation: "manualPaymentRecord", agreementId: ag.id, method: "cash", status: "collected", amountCents: 5000, reference: "CASH-001", evidence: "Duplicate" });
    assert.equal(pDup.status, 409);

    // 8. Notification consent suppression + dedup idempotency + quiet hours.
    const nConsent = (await (await call(ownerFinCookie, { action: "e11", operation: "notificationQueue", clientId: c1.client.id, kind: "reminder", channel: "email_draft", dedupKey: "rem-1", subject: "Reminder", body: "Session tomorrow" })).json()) as { notification: { status: string } };
    assert.equal(nConsent.notification.status, "suppressed_consent");
    assert.equal((await call(ownerFinCookie, { action: "e11", operation: "notificationQueue", kind: "reminder", channel: "email_draft", dedupKey: "rem-1", subject: "Dup", body: "Dup" })).status, 409);

    const nQuiet = (await (await call(ownerFinCookie, { action: "e11", operation: "notificationQueue", kind: "reminder", channel: "email_draft", dedupKey: "quiet-1", subject: "Late", body: "Test", scheduledFor: nyLocalToUtcIso("2027-01-15", "22:30") })).json()) as { notification: { status: string } };
    assert.equal(nQuiet.notification.status, "suppressed_quiet");

    // 9. AI proposal requires explicit approval; finance proposal denied to non-finance owner.
    const prop = (await (await call(ownerOnlyCookie, { action: "e11", operation: "proposalCreate", kind: "refund_draft", summary: "Propose partial refund draft", authorityRequired: "finance" })).json()) as { id: string; requiresApproval: boolean };
    assert.equal(prop.requiresApproval, true);
    assert.equal((await call(ownerOnlyCookie, { action: "e11", operation: "proposalDecide", id: prop.id, status: "approved" })).status, 403);
    assert.equal((await call(ownerFinCookie, { action: "e11", operation: "proposalDecide", id: prop.id, status: "approved" })).status, 200);
  } finally {
    await mf.dispose();
  }
});
