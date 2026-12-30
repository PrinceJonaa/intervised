import { checkoutConfig, ownerBookingCheckout, activeBookingCheckout } from "./bookingCheckout.ts";
import { squareMode } from "./commercial.ts";
import {
  AGREEMENT_TEMPLATES,
  INITIAL_E11_CATALOG,
  HOLD_TTL_SECONDS,
  buildDailySlots,
  calculateQuote,
  isNyQuietHours,
  summarizeLedger,
  type BookingKind,
  type BookingStatus,
  type CatalogItem,
  type CatalogKind,
  type CatalogState,
  type Division,
  type LedgerCategory,
  type ManualPaymentStatus,
  type PaymentMethod,
  type PaymentSchedule,
} from "../src/e11.ts";
import type { Env } from "./worker.ts";

const reply = (status: number, body: object = {}) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });

const publicReply = (status: number, body: object = {}) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  });

const str = (v: unknown, min: number, max: number): string | null =>
  typeof v === "string" && v.trim().length >= min && v.length <= max && !v.includes("\0")
    ? v.trim()
    : null;

const int = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && /^-?\d+$/.test(v) ? Number(v) : NaN;
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
};

const isIsoUtc = (v: unknown): v is string =>
  typeof v === "string" && v.endsWith("Z") && !Number.isNaN(Date.parse(v));

const divisions = new Set<Division>(["Audio", "Visuals", "Web", "Systems"]);
const catalogStates = new Set<CatalogState>(["draft", "preview", "published", "retired"]);
const catalogKinds = new Set<CatalogKind>(["service", "package", "addon", "bundle", "recurring"]);
const bookingKinds = new Set<BookingKind>(["instant", "quote", "recurring", "manual", "blocked"]);
const bookingStatuses = new Set<BookingStatus>([
  "hold",
  "confirmed",
  "rescheduled",
  "completed",
  "cancelled",
  "no_show",
  "blocked",
]);
const manualStatuses = new Set<ManualPaymentStatus>(["pending", "collected", "refunded", "disputed"]);
const ledgerCategories = new Set<LedgerCategory>([
  "cash_collected",
  "earned_revenue",
  "tax",
  "refund",
  "direct_cost",
  "obligation",
  "compensation_due",
  "compensation_paid",
  "proposed_allocation",
]);
const notificationKinds = new Set([
  "booking_confirmation",
  "reminder",
  "quote_expiry",
  "payment_due",
  "delivery_review",
  "reschedule",
  "owner_action",
]);

function rowToCatalog(r: Record<string, unknown>): CatalogItem {
  return {
    slug: String(r.slug),
    version: Number(r.version),
    state: r.state as CatalogState,
    division: r.division as Division,
    kind: r.kind as CatalogKind,
    name: String(r.name),
    summary: String(r.summary),
    priceCents: Number(r.price_cents),
    billingUnit: String(r.billing_unit),
    quoteOnly: r.quote_only === 1 || r.quote_only === true,
    durationMin: Number(r.duration_min),
    bufferMin: Number(r.buffer_min),
    resources: JSON.parse(String(r.resources_json || "[]")),
    deliveryScope: String(r.delivery_scope),
    depositOptions: JSON.parse(String(r.deposit_options_json || "[50,100]")),
    taxBps: Number(r.tax_bps),
    bundleOverrides: JSON.parse(String(r.bundle_overrides_json || "[]")),
    termsNote: String(r.terms_note),
    effectiveFrom: r.effective_from ? String(r.effective_from) : null,
    effectiveTo: r.effective_to ? String(r.effective_to) : null,
  };
}

async function loadCatalog(env: Env, includeNonPublished: boolean): Promise<CatalogItem[]> {
  try {
    const [res] = await env.DB.batch([
      env.DB.prepare("SELECT * FROM e11_catalog_head ORDER BY division, kind, name"),
    ]);
    const rows = res.results.map(rowToCatalog);
    const merged = new Map<string, CatalogItem>();
    for (const item of INITIAL_E11_CATALOG) merged.set(item.slug, item);
    for (const row of rows) merged.set(row.slug, row);
    const all = Array.from(merged.values());
    return includeNonPublished ? all : all.filter((c) => c.state === "published");
  } catch {
    return includeNonPublished
      ? INITIAL_E11_CATALOG
      : INITIAL_E11_CATALOG.filter((c) => c.state === "published");
  }
}

// Public read: only published catalog items (never drafts or private notes).
export async function publicCatalog(req: Request, env: Env) {
  if (req.method !== "GET") return reply(405, { error: "Use GET." });
  const items = await loadCatalog(env, false);
  return publicReply(200, {
    currency: "USD",
    timezone: "America/New_York",
    checkoutSchedules: ["deposit_50", "full_100"],
    afterpayEligibleLive: false,
    items,
  });
}

// Public read: available time windows without exposing client identities or notes.
export async function publicAvailability(req: Request, env: Env) {
  if (req.method !== "GET") return reply(405, { error: "Use GET." });
  const url = new URL(req.url);
  const resource = str(url.searchParams.get("resource") ?? "studio-a", 2, 64) ?? "studio-a";
  if (!/^[a-z0-9-]+$/.test(resource)) return reply(400, { error: "Invalid resource." });
  const dateYmd = url.searchParams.get("date") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) return reply(400, { error: "Use date=YYYY-MM-DD." });
  const durationMin = int(url.searchParams.get("duration") ?? "120", 30, 480);
  const bufferMin = int(url.searchParams.get("buffer") ?? "15", 0, 120);
  if (durationMin === null || bufferMin === null) return reply(400, { error: "Invalid duration." });

  let busy: { startUtc: string; endUtc: string; bufferMin: number }[] = [];
  try {
    const [res] = await env.DB.batch([
      env.DB.prepare(
        `SELECT start_utc, end_utc, buffer_min FROM e11_bookings
         WHERE resource = ? AND (status IN ('confirmed','rescheduled','blocked') OR (status = 'hold' AND (hold_expires IS NULL OR hold_expires > unixepoch())))`,
      ).bind(resource),
    ]);
    busy = res.results.map((r) => ({
      startUtc: String(r.start_utc),
      endUtc: String(r.end_utc),
      bufferMin: Number(r.buffer_min ?? 15),
    }));
  } catch {
    return reply(503, { error: "Availability is temporarily unavailable. Please try again." });
  }
  const slots = buildDailySlots({ dateYmd, durationMin, bufferMin, busy }).map(slot => ({
    ...slot,
    available: slot.available && Date.parse(slot.startUtc) > Date.now(),
  }));
  return reply(200, { resource, date: dateYmd, timezone: "America/New_York", durationMin, slots });
}

// Public stateless server-side quote calculation (no DB writes, no charges).
export async function publicQuote(env: Env, body: Record<string, unknown> | null) {
  if (!body || typeof body !== "object") return reply(400, { error: "Invalid quote request." });
  const selectedSlugs = Array.isArray(body.selectedSlugs)
    ? body.selectedSlugs.filter((x): x is string => typeof x === "string").slice(0, 20)
    : [];
  const bundleSlug = typeof body.bundleSlug === "string" && body.bundleSlug ? body.bundleSlug : null;
  const schedule: PaymentSchedule = body.schedule === "full_100" ? "full_100" : "deposit_50";
  const catalog = await loadCatalog(env, false);
  const calc = calculateQuote({
    catalog,
    selectedSlugs,
    bundleSlug,
    schedule,
    merchantAfterpayEligible: env.SQUARE_AFTERPAY_ENABLED === "true",
  });
  return reply(200, calc);
}

// Authenticated checkout hold; never confirms payment or a booking.
export async function e11ClientHold(env: Env, digest: string, input: Record<string, unknown>) {
  if (env.E11_SELF_SERVICE_HOLDS !== "true") return reply(503, { error: "Online reservations are not enabled yet." });
  const client = await env.DB.prepare(
    "SELECT c.id, c.principal FROM e11_clients c JOIN member_sessions s ON s.principal=c.principal JOIN studio_members m ON m.principal=c.principal WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1 AND c.merged_into IS NULL ORDER BY c.id LIMIT 1"
  ).bind(digest).first();
  if (!client) return reply(403, { error: "Sign in with a linked client account." });
  const slug = str(input.serviceSlug, 2, 80);
  const start = input.startUtc;
  if (!slug || !isIsoUtc(start)) return reply(400, { error: "Choose a service and time." });
  const item = (await loadCatalog(env, false)).find(c => c.slug === slug);
  if (!item || item.kind === "bundle" || item.quoteOnly || !item.resources.includes("studio-a") || item.durationMin < 30 || item.durationMin > 480)
    return reply(400, { error: "This service requires an inquiry." });
  const now = Date.now();
  if (Date.parse(start) < now + 48 * 3600000 || Date.parse(start) > now + 30 * 86400000)
    return reply(400, { error: "Choose a time between 48 hours and 30 days ahead." });
  const dateYmd = new Intl.DateTimeFormat("en-CA", {timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(start));
  const slot = buildDailySlots({dateYmd,durationMin:item.durationMin,bufferMin:item.bufferMin,busy:[]}).find(s => s.startUtc === start);
  if (!slot) return reply(400, { error: "Choose a listed studio time." });
  const id = "bk_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  const expires = Math.floor(now / 1000) + HOLD_TTL_SECONDS;
  const saved = await env.DB.prepare(
    `INSERT INTO e11_bookings(id,client_id,service_slug,resource,kind,title,start_utc,end_utc,buffer_min,status,hold_expires,policy_note,version,actor)
    SELECT ?,?,?, 'studio-a','instant',?,?,?,?,'hold',?,'Pending verified payment',1,?
    WHERE NOT EXISTS (SELECT 1 FROM e11_bookings x WHERE
      (x.status='hold' AND (x.hold_expires IS NULL OR x.hold_expires>unixepoch()) AND x.client_id IN (SELECT id FROM e11_clients WHERE principal=?))
      OR (x.resource='studio-a' AND (x.status IN ('confirmed','rescheduled','blocked') OR (x.status='hold' AND (x.hold_expires IS NULL OR x.hold_expires>unixepoch())))
      AND datetime(x.start_utc)<datetime(?, '+' || max(x.buffer_min,?) || ' minutes')
      AND datetime(?)<datetime(x.end_utc,'+' || max(x.buffer_min,?) || ' minutes')))
    RETURNING id,status,hold_expires`
  ).bind(id,String(client.id),slug,item.name,start,slot.endUtc,item.bufferMin,expires,String(client.principal),String(client.principal),slot.endUtc,item.bufferMin,start,item.bufferMin).first();
  if (!saved) return reply(409, { error: "Time unavailable or you already have an active hold." });
  return reply(200, { booking:saved, startUtc:start, endUtc:slot.endUtc });
}

// Release only the caller's own unpaid, active hold. Never cancel a confirmed booking.
export async function e11ClientReleaseHold(env: Env, digest: string, input: Record<string, unknown>) {
  const id = str(input.id, 6, 64);
  if (!id) return reply(400, { error: "Invalid reservation." });
  const saved = await env.DB.prepare(
    `UPDATE e11_bookings SET status='cancelled',hold_expires=NULL,version=version+1
    WHERE id=? AND status='hold' AND hold_expires>unixepoch()
    AND client_id IN (SELECT c.id FROM e11_clients c JOIN member_sessions s ON s.principal=c.principal
    JOIN studio_members m ON m.principal=c.principal WHERE s.digest=? AND s.expires>unixepoch()
    AND m.active=1 AND c.merged_into IS NULL)
    RETURNING id,status`
  ).bind(id,digest).first();
  return saved ? reply(200,{booking:saved}) : reply(409,{error:"Reservation expired or unavailable."});
}

// Recover an active hold after refresh without exposing another client's records.
export async function e11ClientHoldStatus(env: Env, digest: string) {
  const linked = digest && await env.DB.prepare(
    `SELECT 1 FROM e11_clients c JOIN member_sessions s ON s.principal=c.principal
     JOIN studio_members m ON m.principal=c.principal
     WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1 AND c.merged_into IS NULL LIMIT 1`
  ).bind(digest).first();
  if (!linked) return reply(200, { enabled:false, booking:null });
  const row = await env.DB.prepare(
    `SELECT b.id,b.service_slug,b.start_utc,b.end_utc,b.hold_expires,b.status
    FROM e11_bookings b JOIN e11_clients c ON c.id=b.client_id
    JOIN member_sessions s ON s.principal=c.principal
    JOIN studio_members m ON m.principal=c.principal
    WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1 AND c.merged_into IS NULL
    AND b.kind='instant' AND b.status='hold' AND b.hold_expires>unixepoch()
    ORDER BY b.hold_expires DESC LIMIT 1`
  ).bind(digest).first();
  return reply(200,{enabled:env.E11_SELF_SERVICE_HOLDS==="true",booking:row,checkout:await activeBookingCheckout(env,digest),checkoutEnabled:!!checkoutConfig(env),serverTime:Math.floor(Date.now()/1000)});
}

// Checkout preview: authoritative published pricing, no payment creation.
export async function e11ClientCheckoutPreview(env: Env, digest: string, input: Record<string, unknown>) {
  const id = str(input.id, 6, 64);
  if (!id) return reply(400,{error:"Invalid reservation."});
  const row = await env.DB.prepare(
    `SELECT b.id,b.service_slug,b.start_utc,b.end_utc,b.hold_expires,b.version
    FROM e11_bookings b JOIN e11_clients c ON c.id=b.client_id
    JOIN member_sessions s ON s.principal=c.principal
    JOIN studio_members m ON m.principal=c.principal
    WHERE b.id=? AND s.digest=? AND s.expires>unixepoch() AND m.active=1
    AND c.merged_into IS NULL AND b.kind='instant' AND b.status='hold' AND b.hold_expires>unixepoch()`
  ).bind(id,digest).first();
  if (!row) return reply(409,{error:"Reservation expired or unavailable."});
  const [result] = await env.DB.batch([env.DB.prepare("SELECT * FROM e11_catalog_head WHERE slug=?").bind(String(row.service_slug))]);
  const item = result.results.length ? rowToCatalog(result.results[0]) : INITIAL_E11_CATALOG.find(c=>c.slug===row.service_slug);
  if (!item || item.state!=="published" || item.quoteOnly || !item.resources.includes("studio-a") ||
      Date.parse(String(row.end_utc))-Date.parse(String(row.start_utc))!==item.durationMin*60000)
    return reply(409,{error:"Service changed. Release the hold and choose again."});
  const schedule: PaymentSchedule = input.schedule==="full_100"?"full_100":"deposit_50";
  if (!item.depositOptions.includes(schedule==="full_100"?100:50)) return reply(400,{error:"Payment schedule unavailable."});
  const quote = calculateQuote({catalog:[item],selectedSlugs:[item.slug],bundleSlug:null,schedule,merchantAfterpayEligible:false});
  if (!Number.isSafeInteger(quote.depositCents)||quote.depositCents<=0||quote.quoteOnly||quote.hasDraftItems)
    return reply(409,{error:"This reservation requires a custom quote."});
  return reply(200,{bookingId:id,currency:"USD",schedule,totalCents:quote.totalCents,dueCents:quote.depositCents,balanceCents:quote.balanceDueCents,holdExpires:row.hold_expires,startsAt:row.start_utc,endsAt:row.end_utc,bookingVersion:row.version,checkoutEnabled:!!checkoutConfig(env),terms:checkoutConfig(env)?.terms ?? null});
}

// Client-scoped read: ONLY the signed-in client principal's own records.
export async function e11ClientPortal(env: Env, digest: string) {
  const memberRow = await env.DB.prepare(
    "SELECT s.principal FROM member_sessions s JOIN studio_members m ON m.principal=s.principal WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1",
  )
    .bind(digest)
    .first();
  if (!memberRow) return reply(403, { error: "Sign in required." });
  const principal = String(memberRow.principal);

  const [clientsRes, bookingsRes, agreementsRes, paymentsRes] = await env.DB.batch([
    env.DB.prepare(
      "SELECT id, display_name, kind, preferred_channel, consent_updates FROM e11_clients WHERE principal=? AND merged_into IS NULL",
    ).bind(principal),
    env.DB.prepare(
      `SELECT b.id, b.service_slug, b.resource, b.title, b.start_utc, b.end_utc, b.status, b.policy_note
       FROM e11_bookings b JOIN e11_clients c ON c.id=b.client_id
       WHERE c.principal=? AND c.merged_into IS NULL ORDER BY b.start_utc DESC LIMIT 50`,
    ).bind(principal),
    env.DB.prepare(
      `SELECT a.id, a.receipt, a.division, a.version, a.revision, a.state, a.scope_json,
              a.total_cents, a.deposit_pct, a.deposit_cents, a.discount_cents, a.tax_cents,
              a.schedule_kind, a.payment_method, a.afterpay_eligible, a.expires_at, a.acceptance_evidence
       FROM e11_agreements_head a JOIN e11_clients c ON c.id=a.client_id
       WHERE c.principal=? AND c.merged_into IS NULL ORDER BY a.recorded DESC LIMIT 50`,
    ).bind(principal),
    env.DB.prepare(
      `SELECT p.id, p.agreement_id, p.method, p.status, p.amount_cents, p.reference, p.recorded
       FROM e11_manual_payments p
       JOIN e11_agreements_head a ON a.id=p.agreement_id
       JOIN e11_clients c ON c.id=a.client_id
       WHERE c.principal=? AND c.merged_into IS NULL ORDER BY p.recorded DESC LIMIT 50`,
    ).bind(principal),
  ]);

  return reply(200, {
    clients: clientsRes.results,
    bookings: bookingsRes.results,
    agreements: agreementsRes.results.map((r) => ({
      ...r,
      scope: JSON.parse(String(r.scope_json || "{}")),
    })),
    payments: paymentsRes.results,
  });
}

// Owner & independent finance-gated E11 operational dispatcher.
export async function e11Owner(
  env: Env,
  digest: string,
  input: Record<string, unknown>,
) {
  const ownerGate =
    "SELECT s.principal FROM member_sessions s JOIN studio_members m ON m.principal=s.principal JOIN studio_owners o ON o.principal=s.principal WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1 AND o.active=1";
  const actorRow = await env.DB.prepare(ownerGate).bind(digest).first();
  if (!actorRow) return reply(403, { error: "Owner access required." });
  const actor = String(actorRow.principal);

  const financeRow = await env.DB.prepare(
    "SELECT principal FROM finance_access WHERE principal=? AND active=1",
  )
    .bind(actor)
    .first();
  const hasFinance = !!financeRow;
  const requireFinance = () =>
    hasFinance ? null : reply(403, { error: "Independent finance access required." });

  const op = str(input.operation, 2, 48);
  const db = env.DB;

  // --- E11.09 Phone-first Command Center Overview ---
  if (op === "overview") {
    const nowIso = new Date().toISOString();
    const weekIso = new Date(Date.now() + 7 * 86400_000).toISOString();
    const [upcoming, holds, clientsCount, inboxCount, notifsQueued, openProposals] = await db.batch([
      db.prepare(
        `SELECT id, resource, title, start_utc, end_utc, status FROM e11_bookings
         WHERE status IN ('confirmed','rescheduled','hold','blocked') AND end_utc >= ? AND start_utc <= ?
         ORDER BY start_utc ASC LIMIT 25`,
      ).bind(nowIso, weekIso),
      db.prepare(
        "SELECT count(*) AS n FROM e11_bookings WHERE status='hold' AND (hold_expires IS NULL OR hold_expires > unixepoch())",
      ),
      db.prepare("SELECT count(*) AS n FROM e11_clients WHERE merged_into IS NULL"),
      db.prepare("SELECT count(*) AS n FROM inquiries WHERE status='new'"),
      db.prepare("SELECT count(*) AS n FROM e11_notifications WHERE status IN ('queued','suppressed_quiet')"),
      db.prepare("SELECT count(*) AS n FROM e11_action_proposals WHERE status='proposed'"),
    ]);

    let finance: Record<string, unknown> | null = null;
    if (hasFinance) {
      const [ledger, agreements, manualPay] = await db.batch([
        db.prepare("SELECT division, category, amount_cents FROM e11_ledger_entries"),
        db.prepare("SELECT count(*) AS n FROM e11_agreements_head WHERE state IN ('draft','sent')"),
        db.prepare("SELECT status, count(*) AS n FROM e11_manual_payments GROUP BY status"),
      ]);
      const summary = summarizeLedger(
        ledger.results.map((r) => ({
          division: String(r.division),
          category: r.category as LedgerCategory,
          amountCents: Number(r.amount_cents),
        })),
      );
      finance = {
        openAgreements: Number(agreements.results[0]?.n ?? 0),
        paymentCounts: Object.fromEntries(
          manualPay.results.map((r) => [String(r.status), Number(r.n)]),
        ),
        cashCollected: summary.overall.cashCollected,
        earnedRevenue: summary.overall.earnedRevenue,
        refunds: summary.overall.refunds,
        compensationDue: summary.overall.compensationDue,
      };
    }

    return reply(200, {
      financeAccess: hasFinance,
      upcoming: upcoming.results,
      counts: {
        activeHolds: Number(holds.results[0]?.n ?? 0),
        clients: Number(clientsCount.results[0]?.n ?? 0),
        newInquiries: Number(inboxCount.results[0]?.n ?? 0),
        queuedNotifications: Number(notifsQueued.results[0]?.n ?? 0),
        openProposals: Number(openProposals.results[0]?.n ?? 0),
      },
      finance,
      sandbox: squareMode(env) === "sandbox",
      live: squareMode(env) === "production",
      afterpayLive: env.SQUARE_AFTERPAY_ENABLED === "true",
    });
  }

  // --- E11.01 Service Catalog & Pricing ---
  if (op === "catalogList") {
    const items = await loadCatalog(env, true);
    const [hist] = await db.batch([
      db.prepare("SELECT slug, version, state, price_cents, recorded FROM e11_catalog_versions ORDER BY recorded DESC LIMIT 60"),
    ]);
    return reply(200, { items, history: hist.results });
  }
  if (op === "catalogSave") {
    const slug = str(input.slug, 2, 80);
    const name = str(input.name, 2, 140);
    const summary = str(input.summary ?? "", 0, 600) ?? "";
    const division = input.division as Division;
    const kind = input.kind as CatalogKind;
    const state = input.state as CatalogState;
    const priceCents = int(input.priceCents, 0, 100_000_000);
    const billingUnit = str(input.billingUnit ?? "session", 1, 32);
    const durationMin = int(input.durationMin ?? 0, 0, 1440);
    const bufferMin = int(input.bufferMin ?? 0, 0, 240);
    const taxBps = int(input.taxBps ?? 0, 0, 2000);
    const deliveryScope = str(input.deliveryScope ?? "", 0, 1200) ?? "";
    const termsNote = str(input.termsNote ?? "", 0, 1200) ?? "";
    if (
      !slug || !/^[a-z0-9-]+$/.test(slug) ||
      !name || !divisions.has(division) || !catalogKinds.has(kind) || !catalogStates.has(state) ||
      priceCents === null || !billingUnit || durationMin === null || bufferMin === null || taxBps === null
    )
      return reply(400, { error: "Check all catalog fields." });

    const quoteOnly = input.quoteOnly === true ? 1 : 0;
    const resources = Array.isArray(input.resources)
      ? input.resources.filter((x): x is string => typeof x === "string").slice(0, 8)
      : [];
    const overrides = Array.isArray(input.bundleOverrides)
      ? input.bundleOverrides.filter((x): x is string => typeof x === "string").slice(0, 12)
      : [];
    const depositOptions = Array.isArray(input.depositOptions)
      ? input.depositOptions.filter((n): n is number => n === 50 || n === 100)
      : [50, 100];
    if (!depositOptions.length) return reply(400, { error: "Deposit options must be 50% and/or 100%." });

    const cur = await db
      .prepare("SELECT max(version) AS v FROM e11_catalog_versions WHERE slug=?")
      .bind(slug)
      .first();
    const nextVer = Number(cur?.v ?? 0) + 1;
    await db
      .prepare(
        `INSERT INTO e11_catalog_versions(
          slug, version, state, division, kind, name, summary, price_cents, billing_unit,
          quote_only, duration_min, buffer_min, resources_json, delivery_scope,
          deposit_options_json, tax_bps, bundle_overrides_json, effective_from, effective_to, terms_note, actor
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        slug, nextVer, state, division, kind, name, summary, priceCents, billingUnit,
        quoteOnly, durationMin, bufferMin, JSON.stringify(resources), deliveryScope,
        JSON.stringify(depositOptions), taxBps, JSON.stringify(overrides),
        str(input.effectiveFrom, 1, 40), str(input.effectiveTo, 1, 40), termsNote, actor,
      )
      .first();
    return reply(200, { slug, version: nextVer, state });
  }

  if (op === "bookingCheckoutStatus" || op === "bookingCheckoutClose" || op === "bookingCheckoutRecover") {
    const denied = requireFinance();
    if (denied) return denied;
    return ownerBookingCheckout(env, input);
  }

  // --- E11.02 Booking & Capacity (atomic D1 conflict check) ---
  if (op === "bookingsList") {
    const base = "SELECT b.*, c.display_name AS client_name";
    const join = " FROM e11_bookings b LEFT JOIN e11_clients c ON c.id=b.client_id";
    const order = " ORDER BY b.start_utc DESC LIMIT 100";
    let res;
    try {
      [res] = await db.batch([db.prepare(base + ",p.state AS payment_state,(p.refunded_cents>0) AS payment_refund_review,p.notes AS booking_notes" +
        join + " LEFT JOIN e11_paid_checkouts p ON p.booking_id=b.id" + order)]);
    } catch (error) {
      if (!/no such table.*e11_paid_checkouts/i.test(String(error))) throw error;
      [res] = await db.batch([db.prepare(base + join + order)]);
    }
    return reply(200, { bookings: res.results, financeAccess:hasFinance });
  }
  if (op === "bookingCreate") {
    const resource = str(input.resource ?? "studio-a", 2, 64);
    const kind = input.kind as BookingKind;
    const title = str(input.title, 1, 160);
    const startUtc = input.startUtc;
    const endUtc = input.endUtc;
    const bufferMin = int(input.bufferMin ?? 15, 0, 240);
    const status = (input.kind === "blocked" ? "blocked" : input.status ?? "hold") as BookingStatus;
    if (
      !resource || !/^[a-z0-9-]+$/.test(resource) ||
      !bookingKinds.has(kind) || !bookingStatuses.has(status) ||
      !title || !isIsoUtc(startUtc) || !isIsoUtc(endUtc) ||
      Date.parse(endUtc) <= Date.parse(startUtc) || bufferMin === null
    )
      return reply(400, { error: "Check booking resource, type, and UTC times." });

    const id = "bk_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    const holdExpires = status === "hold" ? Math.floor(Date.now() / 1000) + HOLD_TTL_SECONDS : null;
    const clientId = str(input.clientId, 6, 64);
    const serviceSlug = str(input.serviceSlug, 2, 80);
    const receipt = str(input.receipt, 6, 32);
    const policyNote = str(input.policyNote ?? "", 0, 800) ?? "";

    // Atomic conflict guard in SQLite: respects buffer_min on BOTH new and existing active/unexpired rows.
    const saved = await db
      .prepare(
        `INSERT INTO e11_bookings(
          id, client_id, service_slug, resource, kind, title, start_utc, end_utc,
          buffer_min, status, hold_expires, receipt, policy_note, version, actor
        )
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?
        WHERE NOT EXISTS (
          SELECT 1 FROM e11_bookings x
          WHERE x.resource = ?
            AND (x.status IN ('confirmed','rescheduled','blocked') OR (x.status = 'hold' AND (x.hold_expires IS NULL OR x.hold_expires > unixepoch())))
            AND datetime(x.start_utc) < datetime(?, '+' || max(x.buffer_min, ?) || ' minutes')
            AND datetime(?, '+' || 0 || ' seconds') < datetime(x.end_utc, '+' || max(x.buffer_min, ?) || ' minutes')
        )
        RETURNING id, status, hold_expires`,
      )
      .bind(
        id, clientId, serviceSlug, resource, kind, title, startUtc, endUtc,
        bufferMin, status, holdExpires, receipt, policyNote, actor,
        resource, endUtc, bufferMin, startUtc, bufferMin,
      )
      .first();

    if (!saved) return reply(409, { error: "Time slot conflicts with an existing booking, hold, or block." });
    return reply(200, { booking: saved });
  }
  if (op === "bookingTransition") {
    const id = str(input.id, 6, 64);
    const status = input.status as BookingStatus;
    const version = int(input.version, 1, 1_000_000);
    const policyNote = str(input.policyNote ?? "", 0, 800) ?? "";
    if (!id || !bookingStatuses.has(status) || version === null)
      return reply(400, { error: "Invalid booking transition." });
    const startUtc = isIsoUtc(input.startUtc) ? input.startUtc : null;
    const endUtc = isIsoUtc(input.endUtc) ? input.endUtc : null;
    if ((startUtc && !endUtc) || (!startUtc && endUtc) || (startUtc && endUtc && Date.parse(endUtc) <= Date.parse(startUtc)))
      return reply(400, { error: "Provide valid UTC start and end times." });

    const cur = await db.prepare("SELECT * FROM e11_bookings WHERE id=?").bind(id).first();
    if (!cur) return reply(404, { error: "Booking not found." });
    const nextStart = startUtc ?? String(cur.start_utc);
    const nextEnd = endUtc ?? String(cur.end_utc);
    const resource = String(cur.resource);
    const buf = Number(cur.buffer_min ?? 15);
    const activeTarget = ["confirmed", "rescheduled", "hold", "blocked"].includes(status);

    const updated = await db
      .prepare(
        `UPDATE e11_bookings
         SET status=?, start_utc=?, end_utc=?, policy_note=CASE WHEN ?='' THEN policy_note ELSE ? END,
             hold_expires=CASE WHEN ?='hold' THEN unixepoch()+? ELSE NULL END,
             version=version+1, updated=unixepoch()
         WHERE id=? AND version=?
           AND NOT (status='hold' AND hold_expires IS NULL)
           AND (?=0 OR NOT EXISTS (
             SELECT 1 FROM e11_bookings x
             WHERE x.id<>? AND x.resource=?
               AND (x.status IN ('confirmed','rescheduled','blocked') OR (x.status='hold' AND (x.hold_expires IS NULL OR x.hold_expires>unixepoch())))
               AND datetime(x.start_utc) < datetime(?, '+' || max(x.buffer_min, ?) || ' minutes')
               AND datetime(?) < datetime(x.end_utc, '+' || max(x.buffer_min, ?) || ' minutes')
           ))
         RETURNING id, status, version, start_utc, end_utc`,
      )
      .bind(
        status, nextStart, nextEnd, policyNote, policyNote,
        status, HOLD_TTL_SECONDS, id, version,
        activeTarget ? 1 : 0, id, resource, nextEnd, buf, nextStart, buf,
      )
      .first();
    if (!updated) return reply(409, { error: "Booking changed or conflicts with another slot." });
    return reply(200, { booking: updated });
  }

  // --- E11.03 Client Relationships ---
  if (op === "clientsList") {
    const [res] = await db.batch([
      db.prepare("SELECT * FROM e11_clients WHERE merged_into IS NULL ORDER BY updated DESC LIMIT 100"),
    ]);
    return reply(200, { clients: res.results });
  }
  if (op === "clientSave") {
    const existingId = str(input.id, 6, 64);
    const id = existingId ?? "cl_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    const kind = input.kind === "organization" ? "organization" : "person";
    const displayName = str(input.displayName, 1, 160);
    const email = str(input.email, 3, 254);
    const phone = str(input.phone, 5, 40);
    const channel = ["email", "phone", "portal", "none"].includes(String(input.preferredChannel))
      ? String(input.preferredChannel)
      : "email";
    const consentUpdates = input.consentUpdates === false ? 0 : 1;
    const consentMarketing = input.consentMarketing === true ? 1 : 0;
    const principal = str(input.principal, 1, 200);
    const notes = str(input.notes ?? "", 0, 2000) ?? "";
    if (!displayName || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
      return reply(400, { error: "Provide a name and valid email if entered." });

    if (existingId) {
      const updated = await db
        .prepare(
          `UPDATE e11_clients SET kind=?, display_name=?, email=?, phone=?, preferred_channel=?,
           consent_updates=?, consent_marketing=?, principal=?, notes=?, version=version+1, actor=?, updated=unixepoch()
           WHERE id=? AND merged_into IS NULL RETURNING id, version`,
        )
        .bind(kind, displayName, email, phone, channel, consentUpdates, consentMarketing, principal, notes, actor, id)
        .first();
      if (!updated) return reply(404, { error: "Client not found." });
      await db
        .prepare("INSERT INTO e11_client_events(id, client_id, kind, summary, actor) VALUES(?,?,?,?,?)")
        .bind("ev_" + crypto.randomUUID().slice(0, 16), id, "updated", "Client profile updated", actor)
        .first();
      return reply(200, { client: updated });
    }
    await db
      .prepare(
        `INSERT INTO e11_clients(id, kind, display_name, email, phone, preferred_channel,
         consent_updates, consent_marketing, principal, notes, version, actor)
         VALUES(?,?,?,?,?,?,?,?,?,?,1,?)`,
      )
      .bind(id, kind, displayName, email, phone, channel, consentUpdates, consentMarketing, principal, notes, actor)
      .first();
    await db
      .prepare("INSERT INTO e11_client_events(id, client_id, kind, summary, actor) VALUES(?,?,?,?,?)")
      .bind("ev_" + crypto.randomUUID().slice(0, 16), id, "created", "Client record created", actor)
      .first();
    return reply(200, { client: { id, version: 1 } });
  }
  if (op === "clientMerge") {
    const sourceId = str(input.sourceId, 6, 64);
    const targetId = str(input.targetId, 6, 64);
    if (!sourceId || !targetId || sourceId === targetId)
      return reply(400, { error: "Choose two distinct clients to merge." });
    const [src, tgt] = await db.batch([
      db.prepare("SELECT id FROM e11_clients WHERE id=? AND merged_into IS NULL").bind(sourceId),
      db.prepare("SELECT id FROM e11_clients WHERE id=? AND merged_into IS NULL").bind(targetId),
    ]);
    if (!src.results.length || !tgt.results.length)
      return reply(404, { error: "Both clients must be active." });
    await db.batch([
      db.prepare("UPDATE e11_clients SET merged_into=?, version=version+1, updated=unixepoch() WHERE id=?").bind(targetId, sourceId),
      db.prepare("UPDATE e11_bookings SET client_id=? WHERE client_id=?").bind(targetId, sourceId),
      db.prepare("UPDATE e11_agreements SET client_id=? WHERE client_id=?").bind(targetId, sourceId),
      db.prepare("UPDATE e11_notifications SET client_id=? WHERE client_id=?").bind(targetId, sourceId),
      db.prepare("INSERT INTO e11_client_events(id, client_id, kind, ref_id, summary, actor) VALUES(?,?,?,?,?,?)")
        .bind("ev_" + crypto.randomUUID().slice(0, 16), targetId, "merge", sourceId, "Merged duplicate record " + sourceId, actor),
    ]);
    return reply(200, { mergedInto: targetId, sourceId });
  }
  if (op === "clientExport") {
    const id = str(input.id, 6, 64);
    if (!id) return reply(400, { error: "Select a client." });
    const [clientRes, events, bookings, agreements] = await db.batch([
      db.prepare("SELECT * FROM e11_clients WHERE id=?").bind(id),
      db.prepare("SELECT * FROM e11_client_events WHERE client_id=? ORDER BY recorded DESC").bind(id),
      db.prepare("SELECT * FROM e11_bookings WHERE client_id=? ORDER BY start_utc DESC").bind(id),
      db.prepare("SELECT * FROM e11_agreements_head WHERE client_id=? ORDER BY recorded DESC").bind(id),
    ]);
    if (!clientRes.results.length) return reply(404, { error: "Client not found." });
    return reply(200, {
      exportedAt: new Date().toISOString(),
      client: clientRes.results[0],
      events: events.results,
      bookings: bookings.results,
      agreements: agreements.results,
    });
  }

  // --- E11.04 Quotes & Agreements (finance_access required) ---
  if (op === "agreementsList") {
    const denied = requireFinance();
    if (denied) return denied;
    const [res] = await db.batch([
      db.prepare(
        `SELECT a.*, c.display_name AS client_name
         FROM e11_agreements_head a LEFT JOIN e11_clients c ON c.id=a.client_id
         ORDER BY a.recorded DESC LIMIT 80`,
      ),
    ]);
    return reply(200, {
      templates: AGREEMENT_TEMPLATES,
      agreements: res.results.map((r) => ({
        ...r,
        scope: JSON.parse(String(r.scope_json || "{}")),
      })),
    });
  }
  if (op === "agreementCreate") {
    const denied = requireFinance();
    if (denied) return denied;
    const division = input.division as Division;
    const schedule: PaymentSchedule = input.schedule === "full_100" ? "full_100" : "deposit_50";
    if (input.depositPct !== undefined && input.depositPct !== 50 && input.depositPct !== 100)
      return reply(400, { error: "Only 50% deposit or 100% full payment are allowed." });
    if (!divisions.has(division)) return reply(400, { error: "Choose a division." });

    const paymentMethod = (["card", "afterpay", "cash", "external"].includes(String(input.paymentMethod))
      ? String(input.paymentMethod)
      : "card") as PaymentMethod;
    if (paymentMethod === "afterpay" && schedule !== "full_100")
      return reply(400, { error: "Afterpay requires 100% full payment schedule." });

    const selectedSlugs = Array.isArray(input.selectedSlugs)
      ? input.selectedSlugs.filter((x): x is string => typeof x === "string")
      : [];
    const bundleSlug = str(input.bundleSlug, 2, 80);
    const discountCents = int(input.discountCents ?? 0, 0, 100_000_000) ?? 0;
    const taxBps = int(input.taxBps ?? 0, 0, 2000) ?? 0;
    const catalog = await loadCatalog(env, true);
    const calc = calculateQuote({
      catalog,
      selectedSlugs,
      bundleSlug,
      discountCents,
      taxBps,
      schedule,
      merchantAfterpayEligible: env.SQUARE_AFTERPAY_ENABLED === "true",
    });
    const manualTotal = int(input.customTotalCents, 0, 100_000_000);
    const totalCents = calc.lines.length ? calc.totalCents : (manualTotal ?? 0);
    if (totalCents <= 0) return reply(400, { error: "Select services or enter a positive USD total." });
    const depositCents = schedule === "full_100" ? totalCents : Math.ceil(totalCents / 2);

    const id = "ag_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    const template = AGREEMENT_TEMPLATES[division];
    const scope = {
      template,
      notes: str(input.notes ?? "", 0, 1500) ?? "",
      lines: calc.lines,
      bundleApplied: calc.bundleApplied,
      afterpay: calc.afterpay,
    };
    await db
      .prepare(
        `INSERT INTO e11_agreements(
          id, receipt, client_id, division, version, revision, state, scope_json,
          total_cents, deposit_pct, deposit_cents, discount_cents, tax_cents,
          schedule_kind, payment_method, afterpay_eligible, expires_at, actor
        ) VALUES(?,?,?,?,1,1,'draft',?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, str(input.receipt, 6, 32), str(input.clientId, 6, 64), division,
        JSON.stringify(scope), totalCents, calc.depositPct, depositCents,
        calc.discountCents, calc.taxCents, schedule, paymentMethod,
        calc.afterpay.eligible ? 1 : 0, str(input.expiresAt, 8, 40), actor,
      )
      .first();
    return reply(200, { id, version: 1, totalCents, depositCents, calc });
  }
  if (op === "agreementAccept" || op === "agreementChangeOrder" || op === "agreementExpire") {
    const denied = requireFinance();
    if (denied) return denied;
    const id = str(input.id, 6, 64);
    const version = int(input.version, 1, 100_000);
    if (!id || version === null) return reply(400, { error: "Invalid agreement reference." });
    const cur = await db.prepare("SELECT * FROM e11_agreements_head WHERE id=?").bind(id).first();
    if (!cur) return reply(404, { error: "Agreement not found." });
    if (Number(cur.version) !== version) return reply(409, { error: "Agreement changed; refresh first." });

    const nextVer = version + 1;
    const val = (k: string): string | number | null => {
      const v = cur[k];
      return typeof v === "string" || typeof v === "number" ? v : null;
    };
    if (op === "agreementExpire") {
      if (cur.state === "accepted") return reply(409, { error: "Accepted agreements cannot expire." });
      await db
        .prepare(
          `INSERT INTO e11_agreements(id,receipt,client_id,division,version,revision,state,scope_json,total_cents,deposit_pct,deposit_cents,discount_cents,tax_cents,schedule_kind,payment_method,afterpay_eligible,expires_at,acceptance_evidence,actor)
           VALUES(?,?,?,?,?,?,'expired',?,?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          id, val("receipt"), val("client_id"), val("division"), nextVer, val("revision"),
          val("scope_json"), val("total_cents"), val("deposit_pct"), val("deposit_cents"),
          val("discount_cents"), val("tax_cents"), val("schedule_kind"), val("payment_method"),
          val("afterpay_eligible"), val("expires_at"), val("acceptance_evidence"), actor,
        )
        .first();
      return reply(200, { id, version: nextVer, state: "expired" });
    }
    if (op === "agreementAccept") {
      if (cur.state === "accepted") return reply(409, { error: "Already accepted." });
      const evidence = str(input.evidence, 6, 1200);
      if (!evidence) return reply(400, { error: "Record explicit client acceptance evidence." });
      await db
        .prepare(
          `INSERT INTO e11_agreements(id,receipt,client_id,division,version,revision,state,scope_json,total_cents,deposit_pct,deposit_cents,discount_cents,tax_cents,schedule_kind,payment_method,afterpay_eligible,expires_at,acceptance_evidence,actor)
           VALUES(?,?,?,?,?,?,'accepted',?,?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          id, val("receipt"), val("client_id"), val("division"), nextVer, val("revision"),
          val("scope_json"), val("total_cents"), val("deposit_pct"), val("deposit_cents"),
          val("discount_cents"), val("tax_cents"), val("schedule_kind"), val("payment_method"),
          val("afterpay_eligible"), val("expires_at"), evidence, actor,
        )
        .first();
      return reply(200, { id, version: nextVer, state: "accepted" });
    }
    // Change order: preserves previous accepted version immutably and starts a new draft revision.
    const deltaCents = int(input.deltaCents ?? 0, -50_000_000, 50_000_000) ?? 0;
    const reason = str(input.reason, 5, 1000);
    if (!reason) return reply(400, { error: "Describe the scope or price change." });
    const nextTotal = Math.max(0, Number(cur.total_cents) + deltaCents);
    const pct = Number(cur.deposit_pct) === 100 ? 100 : 50;
    const nextDeposit = pct === 100 ? nextTotal : Math.ceil(nextTotal / 2);
    const scope = JSON.parse(String(cur.scope_json || "{}"));
    const updatedScope = {
      ...scope,
      changeOrders: [
        ...(scope.changeOrders ?? []),
        { fromRevision: Number(cur.revision), reason, deltaCents, at: new Date().toISOString() },
      ],
    };
    await db
      .prepare(
        `INSERT INTO e11_agreements(id,receipt,client_id,division,version,revision,state,scope_json,total_cents,deposit_pct,deposit_cents,discount_cents,tax_cents,schedule_kind,payment_method,afterpay_eligible,expires_at,acceptance_evidence,actor)
         VALUES(?,?,?,?,?,?,'draft',?,?,?,?,?,?,?,?,?,?,NULL,?)`,
      )
      .bind(
        id, val("receipt"), val("client_id"), val("division"), nextVer, Number(cur.revision) + 1,
        JSON.stringify(updatedScope), nextTotal, pct, nextDeposit,
        val("discount_cents"), val("tax_cents"), val("schedule_kind"), val("payment_method"),
        val("afterpay_eligible"), str(input.expiresAt, 8, 40) ?? val("expires_at"), actor,
      )
      .first();
    return reply(200, { id, version: nextVer, revision: Number(cur.revision) + 1, state: "draft", totalCents: nextTotal });
  }

  // --- E11.05 Billing (manual/external payment evidence; Square sandbox untouched) ---
  if (op === "paymentsList") {
    const denied = requireFinance();
    if (denied) return denied;
    const [res] = await db.batch([
      db.prepare("SELECT * FROM e11_manual_payments ORDER BY recorded DESC LIMIT 100"),
    ]);
    return reply(200, { payments: res.results });
  }
  if (op === "manualPaymentRecord") {
    const denied = requireFinance();
    if (denied) return denied;
    const agreementId = str(input.agreementId, 6, 64);
    const method = String(input.method);
    const status = input.status as ManualPaymentStatus;
    const amountCents = int(input.amountCents, 1, 100_000_000);
    const feeCents = int(input.feeCents ?? 0, 0, 10_000_000) ?? 0;
    const reference = str(input.reference, 3, 120);
    const evidence = str(input.evidence, 5, 1200);
    if (
      !agreementId || !["cash", "external", "bank", "square_manual"].includes(method) ||
      !manualStatuses.has(status) || amountCents === null || !reference || !evidence
    )
      return reply(400, { error: "Complete all manual payment fields with evidence." });
    const id = "pm_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    const saved = await db
      .prepare(
        `INSERT INTO e11_manual_payments(id, agreement_id, receipt, method, status, amount_cents, fee_cents, reference, evidence, actor)
         VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(reference) DO NOTHING RETURNING id`,
      )
      .bind(id, agreementId, str(input.receipt, 6, 32), method, status, amountCents, feeCents, reference, evidence, actor)
      .first();
    if (!saved) return reply(409, { error: "Duplicate payment reference." });
    return reply(200, { id, status });
  }
  if (op === "manualPaymentStatus") {
    const denied = requireFinance();
    if (denied) return denied;
    const id = str(input.id, 6, 64);
    const status = input.status as ManualPaymentStatus;
    if (!id || !manualStatuses.has(status)) return reply(400, { error: "Invalid status." });
    const updated = await db
      .prepare("UPDATE e11_manual_payments SET status=? WHERE id=? RETURNING id, status")
      .bind(status, id)
      .first();
    if (!updated) return reply(404, { error: "Payment record not found." });
    return reply(200, { payment: updated });
  }

  // --- E11.07 Finance & Compensation (independent finance_access required) ---
  if (op === "financeSummary") {
    const denied = requireFinance();
    if (denied) return denied;
    const [rows] = await db.batch([
      db.prepare("SELECT * FROM e11_ledger_entries ORDER BY recorded DESC LIMIT 200"),
    ]);
    const summary = summarizeLedger(
      rows.results.map((r) => ({
        division: String(r.division),
        category: r.category as LedgerCategory,
        amountCents: Number(r.amount_cents),
      })),
    );
    return reply(200, { ...summary, entries: rows.results });
  }
  if (op === "ledgerAdd") {
    const denied = requireFinance();
    if (denied) return denied;
    const division = input.division as Division;
    const category = input.category as LedgerCategory;
    const amountCents = int(input.amountCents, 1, 100_000_000);
    const reference = str(input.reference, 3, 120);
    const evidence = str(input.evidence, 5, 1200);
    if (!divisions.has(division) || !ledgerCategories.has(category) || amountCents === null || !reference || !evidence)
      return reply(400, { error: "Check division, category, amount, reference, and evidence." });
    const id = "lg_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    const saved = await db
      .prepare(
        `INSERT INTO e11_ledger_entries(id, division, project_ref, category, amount_cents, reference, evidence, contributor, payout_approved, actor)
         VALUES(?,?,?,?,?,?,?,?,0,?) ON CONFLICT(reference) DO NOTHING RETURNING id`,
      )
      .bind(id, division, str(input.projectRef, 1, 120), category, amountCents, reference, evidence, str(input.contributor, 1, 120), actor)
      .first();
    if (!saved) return reply(409, { error: "Duplicate ledger reference." });
    return reply(200, { id });
  }
  if (op === "compensationApprove") {
    const denied = requireFinance();
    if (denied) return denied;
    const id = str(input.id, 6, 64);
    if (!id) return reply(400, { error: "Invalid entry." });
    const updated = await db
      .prepare(
        "UPDATE e11_ledger_entries SET payout_approved=1 WHERE id=? AND category IN ('compensation_due','compensation_paid') RETURNING id, payout_approved",
      )
      .bind(id)
      .first();
    if (!updated) return reply(404, { error: "Compensation entry not found." });
    return reply(200, { entry: updated });
  }

  // --- E11.08 Notifications & AI Action Proposals (draft/approval-only; zero paid SMS) ---
  if (op === "notificationsList") {
    const [notifs, props] = await db.batch([
      db.prepare("SELECT * FROM e11_notifications ORDER BY recorded DESC LIMIT 80"),
      db.prepare("SELECT * FROM e11_action_proposals ORDER BY recorded DESC LIMIT 50"),
    ]);
    return reply(200, { notifications: notifs.results, proposals: props.results });
  }
  if (op === "notificationQueue") {
    const kind = str(input.kind, 2, 40);
    const channel = ["email_draft", "calendar_draft", "owner_queue"].includes(String(input.channel))
      ? String(input.channel)
      : "email_draft";
    const dedupKey = str(input.dedupKey, 3, 160);
    const subject = str(input.subject, 1, 200);
    const bodyText = str(input.body, 1, 3000);
    const scheduledFor = isIsoUtc(input.scheduledFor) ? input.scheduledFor : new Date().toISOString();
    const clientId = str(input.clientId, 6, 64);
    if (!kind || !notificationKinds.has(kind) || !dedupKey || !subject || !bodyText)
      return reply(400, { error: "Complete notification fields." });

    let status = "queued";
    if (clientId && channel !== "owner_queue") {
      const c = await db.prepare("SELECT consent_updates FROM e11_clients WHERE id=?").bind(clientId).first();
      if (!c || c.consent_updates !== 1) status = "suppressed_consent";
    }
    if (status === "queued" && channel !== "owner_queue" && isNyQuietHours(scheduledFor)) {
      status = "suppressed_quiet";
    }
    const id = "nt_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    const saved = await db
      .prepare(
        `INSERT INTO e11_notifications(id, client_id, kind, channel, dedup_key, subject, body, status, scheduled_for, actor)
         VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(dedup_key) DO NOTHING RETURNING id, status`,
      )
      .bind(id, clientId, kind, channel, dedupKey, subject, bodyText, status, scheduledFor, actor)
      .first();
    if (!saved) return reply(409, { error: "Duplicate notification key already queued." });
    return reply(200, { notification: saved });
  }
  if (op === "notificationTransition") {
    const id = str(input.id, 6, 64);
    const status = String(input.status);
    if (!id || !["approved", "sent_manual", "cancelled"].includes(status))
      return reply(400, { error: "Invalid notification transition." });
    const updated = await db
      .prepare("UPDATE e11_notifications SET status=? WHERE id=? RETURNING id, status")
      .bind(status, id)
      .first();
    if (!updated) return reply(404, { error: "Notification not found." });
    return reply(200, { notification: updated });
  }
  if (op === "proposalCreate") {
    const kind = str(input.kind, 2, 64);
    const summary = str(input.summary, 5, 500);
    const authority = ["owner", "finance", "reviewer", "editor"].includes(String(input.authorityRequired))
      ? String(input.authorityRequired)
      : "owner";
    const payload = typeof input.payload === "object" && input.payload ? input.payload : {};
    if (!kind || !summary) return reply(400, { error: "Provide proposal kind and summary." });
    const id = "pr_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    await db
      .prepare(
        "INSERT INTO e11_action_proposals(id, kind, summary, payload_json, authority_required, status, actor) VALUES(?,?,?,?,?,'proposed',?)",
      )
      .bind(id, kind, summary, JSON.stringify({ ...payload, requiresApproval: true }), authority, actor)
      .first();
    return reply(200, { id, requiresApproval: true, status: "proposed" });
  }
  if (op === "proposalDecide") {
    const id = str(input.id, 6, 64);
    const status = input.status === "approved" ? "approved" : input.status === "dismissed" ? "dismissed" : null;
    if (!id || !status) return reply(400, { error: "Choose approved or dismissed." });
    const prop = await db.prepare("SELECT authority_required FROM e11_action_proposals WHERE id=?").bind(id).first();
    if (!prop) return reply(404, { error: "Proposal not found." });
    if (prop.authority_required === "finance" && !hasFinance)
      return reply(403, { error: "Finance authority required to approve this proposal." });
    const updated = await db
      .prepare("UPDATE e11_action_proposals SET status=? WHERE id=? RETURNING id, status")
      .bind(status, id)
      .first();
    return reply(200, { proposal: updated });
  }

  return reply(400, { error: "Unknown E11 operation." });
}
