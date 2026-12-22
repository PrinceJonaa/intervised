// E11 — Commercial Operations & Client Lifecycle shared domain logic.
// All currency values are integer USD cents. All timestamps persist in UTC ISO
// and display in America/New_York (handling EST/EDT transitions).

export type Division = "Audio" | "Visuals" | "Web" | "Systems";
export type CatalogState = "draft" | "preview" | "published" | "retired";
export type CatalogKind = "service" | "package" | "addon" | "bundle" | "recurring";
export type PaymentSchedule = "deposit_50" | "full_100";
export type PaymentMethod = "card" | "afterpay" | "cash" | "external";
export type ManualPaymentStatus = "pending" | "collected" | "refunded" | "disputed";
export type BookingKind = "instant" | "quote" | "recurring" | "manual" | "blocked";
export type BookingStatus =
  | "hold"
  | "confirmed"
  | "rescheduled"
  | "completed"
  | "cancelled"
  | "no_show"
  | "blocked";
export type LedgerCategory =
  | "cash_collected"
  | "earned_revenue"
  | "tax"
  | "refund"
  | "direct_cost"
  | "obligation"
  | "compensation_due"
  | "compensation_paid"
  | "proposed_allocation";

export const STUDIO_TIMEZONE = "America/New_York";
export const HOLD_TTL_SECONDS = 900; // 15 minutes
export const AFTERPAY_MIN_CENTS = 100; // $1.00
export const AFTERPAY_MAX_CENTS = 400000; // $4,000.00 (provider-subject-to-eligibility ceiling)
export const AFTERPAY_FEE_BPS = 600; // Published 6%
export const AFTERPAY_FEE_FIXED_CENTS = 30; // + $0.30 (verify actual merchant rate)

export const ALLOWED_DEPOSIT_PERCENTAGES = [50, 100] as const;

export type CatalogItem = {
  slug: string;
  version: number;
  state: CatalogState;
  division: Division;
  kind: CatalogKind;
  name: string;
  summary: string;
  priceCents: number;
  billingUnit: string;
  quoteOnly: boolean;
  durationMin: number;
  bufferMin: number;
  resources: string[];
  deliveryScope: string;
  depositOptions: number[];
  taxBps: number;
  bundleOverrides: string[];
  termsNote: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
};

// Owner-approved Dec 22 catalog baseline & configurable illustrative add-ons.
// Add-ons marked "draft" require license/delivery confirmation before live checkout.
export const INITIAL_E11_CATALOG: CatalogItem[] = [
  {
    slug: "recording-1h",
    version: 1,
    state: "published",
    division: "Audio",
    kind: "service",
    name: "Recording session (1 hour)",
    summary: "Focused one-hour NYC vocal or voice-over recording session.",
    priceCents: 4500,
    billingUnit: "session",
    quoteOnly: false,
    durationMin: 60,
    bufferMin: 15,
    resources: ["studio-a"],
    deliveryScope: "Guided tracking and raw/agreed vocal takes export.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Standard checkout: 50% deposit or 100% payment. Remaining balance due timing configurable.",
  },
  {
    slug: "recording-2h",
    version: 1,
    state: "published",
    division: "Audio",
    kind: "service",
    name: "Recording session (2 hours)",
    summary: "Standard two-hour NYC lead vocal, harmony, or voice-over session.",
    priceCents: 8000,
    billingUnit: "session",
    quoteOnly: false,
    durationMin: 120,
    bufferMin: 15,
    resources: ["studio-a"],
    deliveryScope: "Guided tracking and export of the agreed vocal takes.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Existing reference offer. Standard checkout: 50% deposit or 100% payment.",
  },
  {
    slug: "recording-4h",
    version: 1,
    state: "published",
    division: "Audio",
    kind: "service",
    name: "Recording session (4 hours)",
    summary: "Extended four-hour NYC tracking block for singles or EP sessions.",
    priceCents: 15000,
    billingUnit: "session",
    quoteOnly: false,
    durationMin: 240,
    bufferMin: 30,
    resources: ["studio-a"],
    deliveryScope: "Extended guided tracking and export of agreed vocal takes.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Standard checkout: 50% deposit or 100% payment.",
  },
  {
    slug: "mix-master-addon",
    version: 1,
    state: "published",
    division: "Audio",
    kind: "addon",
    name: "Mix & master add-on",
    summary: "Balanced stereo mix and mastered WAV for one recorded song.",
    priceCents: 2000,
    billingUnit: "track",
    quoteOnly: false,
    durationMin: 0,
    bufferMin: 0,
    resources: [],
    deliveryScope: "One mixed and mastered WAV delivery with agreed revision scope.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Existing reference add-on rate. Confirm final revision count before booking.",
  },
  {
    slug: "complete-song-package",
    version: 1,
    state: "published",
    division: "Audio",
    kind: "bundle",
    name: "Complete song package (with beat)",
    summary: "Promotional bundle combining a 2-hour recording session, beat, and mix/master.",
    priceCents: 10000,
    billingUnit: "package",
    quoteOnly: false,
    durationMin: 120,
    bufferMin: 15,
    resources: ["studio-a"],
    deliveryScope: "2h recording session, included beat, stereo mix, and mastered WAV.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: ["recording-1h", "recording-2h", "mix-master-addon", "beat-license-addon"],
    termsNote: "Promotional bundle overrides individual recording, mix/master, and beat license line items.",
  },
  {
    slug: "beat-license-addon",
    version: 1,
    state: "draft",
    division: "Audio",
    kind: "addon",
    name: "Beat license add-on",
    summary: "Configurable illustrative beat license option.",
    priceCents: 2500,
    billingUnit: "license",
    quoteOnly: false,
    durationMin: 0,
    bufferMin: 0,
    resources: [],
    deliveryScope: "Standard non-exclusive beat license PDF and WAV lease (terms pending confirmation).",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Draft configurable add-on. Confirm license scope and delivery terms before publication.",
  },
  {
    slug: "stems-addon",
    version: 1,
    state: "draft",
    division: "Audio",
    kind: "addon",
    name: "Tracked stems add-on",
    summary: "Configurable illustrative tracked stems delivery.",
    priceCents: 1500,
    billingUnit: "track",
    quoteOnly: false,
    durationMin: 0,
    bufferMin: 0,
    resources: [],
    deliveryScope: "Exported aligned audio stems for external mixing or remixing (terms pending confirmation).",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Draft configurable add-on. Confirm retention and delivery terms before publication.",
  },
  {
    slug: "portrait-photography",
    version: 1,
    state: "published",
    division: "Visuals",
    kind: "package",
    name: "Portrait photography",
    summary: "Focused portrait session in Manhattan with curated edited selects.",
    priceCents: 10000,
    billingUnit: "from",
    quoteOnly: false,
    durationMin: 90,
    bufferMin: 30,
    resources: ["visuals-kit"],
    deliveryScope: "Planned shoot and agreed set of edited high-resolution selects.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Starting rate. Studio rentals, permits, and styling quoted separately.",
  },
  {
    slug: "music-video",
    version: 1,
    state: "published",
    division: "Visuals",
    kind: "package",
    name: "Music video production",
    summary: "Scoped music video filming and edit package.",
    priceCents: 25000,
    billingUnit: "from",
    quoteOnly: false,
    durationMin: 180,
    bufferMin: 45,
    resources: ["visuals-kit"],
    deliveryScope: "Scoped shoot, edit, color pass, and agreed final master export.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Starting rate. Travel, locations, permits, and specialty gear quoted separately.",
  },
  {
    slug: "artist-website",
    version: 1,
    state: "published",
    division: "Web",
    kind: "package",
    name: "Artist website",
    summary: "Responsive artist hub with music, bio, media embeds, and essential links.",
    priceCents: 30000,
    billingUnit: "from",
    quoteOnly: false,
    durationMin: 0,
    bufferMin: 0,
    resources: [],
    deliveryScope: "Responsive artist site, approved embeds, launch checklist, and handoff notes.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Starting rate. Hosting/domain fees and ongoing updates billed separately.",
  },
  {
    slug: "business-website",
    version: 1,
    state: "published",
    division: "Web",
    kind: "package",
    name: "Business website",
    summary: "Structured company website built for clarity, mobile use, and direct inquiry.",
    priceCents: 75000,
    billingUnit: "from",
    quoteOnly: false,
    durationMin: 0,
    bufferMin: 0,
    resources: [],
    deliveryScope: "Multi-section responsive website, intake flow, analytics-free baseline, and handoff.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Starting rate. Final price confirmed against written scope and milestones.",
  },
  {
    slug: "website-maintenance",
    version: 1,
    state: "published",
    division: "Web",
    kind: "recurring",
    name: "Website maintenance",
    summary: "Ongoing monthly updates, checks, and scoped fixes with explicit allowance.",
    priceCents: 5000,
    billingUnit: "month",
    quoteOnly: false,
    durationMin: 0,
    bufferMin: 0,
    resources: [],
    deliveryScope: "Scheduled maintenance checks and agreed monthly update allowance.",
    depositOptions: [100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Starting monthly rate. Explicit recurring agreement; cancel anytime per notice terms.",
  },
  {
    slug: "custom-software",
    version: 1,
    state: "published",
    division: "Systems",
    kind: "service",
    name: "Custom software",
    summary: "Scoped web applications, internal tools, and integrations.",
    priceCents: 0,
    billingUnit: "quote",
    quoteOnly: true,
    durationMin: 0,
    bufferMin: 0,
    resources: [],
    deliveryScope: "Written specification, milestones, source handoff, and verification notes.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Quote-only after scope discovery.",
  },
  {
    slug: "ai-workflow-setup",
    version: 1,
    state: "published",
    division: "Systems",
    kind: "service",
    name: "AI workflow setup",
    summary: "Repeatable AI-assisted workflow with explicit approval and rollback controls.",
    priceCents: 0,
    billingUnit: "quote",
    quoteOnly: true,
    durationMin: 0,
    bufferMin: 0,
    resources: [],
    deliveryScope: "Configured workflow, sample run, permission boundaries, and rollback guide.",
    depositOptions: [50, 100],
    taxBps: 0,
    bundleOverrides: [],
    termsNote: "Quote-only after scope discovery. Third-party API usage billed directly to owner account.",
  },
];

export type QuoteLine = {
  slug: string;
  name: string;
  unitCents: number;
  quantity: number;
  lineCents: number;
  overriddenBy?: string;
  draft?: boolean;
};

export type QuoteCalculation = {
  lines: QuoteLine[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  schedule: PaymentSchedule;
  depositPct: 50 | 100;
  depositCents: number;
  balanceDueCents: number;
  afterpay: {
    eligible: boolean;
    reason: string;
    estimatedMerchantFeeCents: number;
    payIn4InstallmentCents: number;
    disclosure: string;
  };
  bundleApplied: string | null;
  hasDraftItems: boolean;
  quoteOnly: boolean;
};

export function evaluateAfterpay(
  totalCents: number,
  schedule: PaymentSchedule,
  merchantEligible = false,
) {
  const fee = Math.round((totalCents * AFTERPAY_FEE_BPS) / 10000) + AFTERPAY_FEE_FIXED_CENTS;
  const installment = Math.ceil(totalCents / 4);
  if (schedule !== "full_100") {
    return {
      eligible: false,
      reason: "Square-native Afterpay is available only on 100% full-payment checkouts.",
      estimatedMerchantFeeCents: 0,
      payIn4InstallmentCents: 0,
      disclosure:
        "Choose 100% payment to check Afterpay eligibility (subject to Square merchant, category, order, and customer approval).",
    };
  }
  if (totalCents < AFTERPAY_MIN_CENTS || totalCents > AFTERPAY_MAX_CENTS) {
    return {
      eligible: false,
      reason: "Order total is outside the standard Afterpay eligibility range.",
      estimatedMerchantFeeCents: 0,
      payIn4InstallmentCents: 0,
      disclosure:
        "Afterpay eligibility depends on Square merchant settings, category, order total, and customer approval.",
    };
  }
  return {
    eligible: merchantEligible,
    reason: merchantEligible
      ? "Eligible candidate for Square-native Afterpay (Pay in 4 or monthly invoice options when offered by provider)."
      : "Pending Square merchant/sandbox Afterpay verification. Not active for live charges.",
    estimatedMerchantFeeCents: fee,
    payIn4InstallmentCents: installment,
    disclosure:
      "Square-native Afterpay (no Klarna guarantee). Square pays financed amount less fees (published rate 6% + $0.30; verify actual merchant rate). Provider handles credit decisions; no self-financing.",
  };
}

export function calculateQuote(params: {
  catalog: CatalogItem[];
  selectedSlugs: string[];
  bundleSlug?: string | null;
  discountCents?: number;
  taxBps?: number;
  schedule: PaymentSchedule;
  merchantAfterpayEligible?: boolean;
}): QuoteCalculation {
  const bySlug = new Map(params.catalog.map((c) => [c.slug, c]));
  const bundle = params.bundleSlug ? bySlug.get(params.bundleSlug) : undefined;
  const overrides = new Set(bundle?.bundleOverrides ?? []);
  const unique = Array.from(new Set(params.selectedSlugs.filter((s) => s !== params.bundleSlug)));

  let quoteOnly = false;
  let hasDraftItems = false;
  const lines: QuoteLine[] = [];

  if (bundle) {
    if (bundle.quoteOnly) quoteOnly = true;
    if (bundle.state === "draft") hasDraftItems = true;
    lines.push({
      slug: bundle.slug,
      name: bundle.name,
      unitCents: bundle.priceCents,
      quantity: 1,
      lineCents: bundle.priceCents,
      draft: bundle.state === "draft",
    });
  }

  for (const slug of unique) {
    const item = bySlug.get(slug);
    if (!item) continue;
    if (item.quoteOnly) quoteOnly = true;
    if (item.state === "draft") hasDraftItems = true;
    const isOverridden = !!bundle && overrides.has(slug);
    lines.push({
      slug: item.slug,
      name: item.name,
      unitCents: item.priceCents,
      quantity: 1,
      lineCents: isOverridden ? 0 : item.priceCents,
      overriddenBy: isOverridden ? bundle!.slug : undefined,
      draft: item.state === "draft",
    });
  }

  const subtotalCents = lines.reduce((sum, l) => sum + l.lineCents, 0);
  const discountCents = Math.max(0, Math.min(subtotalCents, Math.trunc(params.discountCents ?? 0)));
  const taxable = subtotalCents - discountCents;
  const taxBps = Math.max(0, Math.min(2000, Math.trunc(params.taxBps ?? 0)));
  const taxCents = Math.round((taxable * taxBps) / 10000);
  const totalCents = taxable + taxCents;
  const depositPct: 50 | 100 = params.schedule === "full_100" ? 100 : 50;
  const depositCents = depositPct === 100 ? totalCents : Math.ceil(totalCents / 2);
  const balanceDueCents = totalCents - depositCents;

  return {
    lines,
    subtotalCents,
    discountCents,
    taxCents,
    totalCents,
    schedule: params.schedule,
    depositPct,
    depositCents,
    balanceDueCents,
    afterpay: evaluateAfterpay(totalCents, params.schedule, params.merchantAfterpayEligible),
    bundleApplied: bundle?.slug ?? null,
    hasDraftItems,
    quoteOnly,
  };
}

// --- E11.02 Booking & capacity (America/New_York <-> UTC, DST-safe) ---

export function getNyOffsetMinutes(utcMs: number): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: STUDIO_TIMEZONE,
    timeZoneName: "shortOffset",
  });
  const part = fmt.formatToParts(new Date(utcMs)).find((p) => p.type === "timeZoneName")?.value ?? "GMT-5";
  const match = part.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!match) return -300;
  const sign = match[1] === "+" ? 1 : -1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? "0"));
}

export function nyLocalToUtcIso(dateYmd: string, timeHm: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd) || !/^\d{2}:\d{2}$/.test(timeHm)) {
    throw Error("Use YYYY-MM-DD and HH:MM in Eastern Time.");
  }
  const [y, m, d] = dateYmd.split("-").map(Number);
  const [hh, mm] = timeHm.split(":").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) {
    throw Error("Invalid date or time.");
  }
  // Treat desired wall-clock as UTC first, then shift by the ET offset at that instant (two-pass for DST edges).
  const naiveUtc = Date.UTC(y, m - 1, d, hh, mm, 0, 0);
  const offset1 = getNyOffsetMinutes(naiveUtc);
  const candidate1 = naiveUtc - offset1 * 60_000;
  const offset2 = getNyOffsetMinutes(candidate1);
  return new Date(naiveUtc - offset2 * 60_000).toISOString();
}

export function formatNy(utcIso: string): string {
  const dt = new Date(utcIso);
  if (Number.isNaN(dt.getTime())) return utcIso;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: STUDIO_TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(dt);
}

export function intervalsOverlap(
  aStartIso: string,
  aEndIso: string,
  bStartIso: string,
  bEndIso: string,
  bufferMin = 0,
): boolean {
  const aS = Date.parse(aStartIso);
  const aE = Date.parse(aEndIso) + bufferMin * 60_000;
  const bS = Date.parse(bStartIso);
  const bE = Date.parse(bEndIso) + bufferMin * 60_000;
  return aS < bE && bS < aE;
}

export type SlotWindow = { startUtc: string; endUtc: string; labelNy: string; available: boolean };

export function buildDailySlots(params: {
  dateYmd: string;
  durationMin: number;
  bufferMin: number;
  openHour?: number;
  closeHour?: number;
  stepMin?: number;
  busy: { startUtc: string; endUtc: string; bufferMin?: number }[];
}): SlotWindow[] {
  const openHour = params.openHour ?? 10;
  const closeHour = params.closeHour ?? 22;
  const stepMin = params.stepMin ?? 60;
  const slots: SlotWindow[] = [];
  for (let mins = openHour * 60; mins + params.durationMin <= closeHour * 60; mins += stepMin) {
    const hh = String(Math.floor(mins / 60)).padStart(2, "0");
    const mm = String(mins % 60).padStart(2, "0");
    const startUtc = nyLocalToUtcIso(params.dateYmd, `${hh}:${mm}`);
    const endUtc = new Date(Date.parse(startUtc) + params.durationMin * 60_000).toISOString();
    const conflict = params.busy.some((b) =>
      intervalsOverlap(
        startUtc,
        endUtc,
        b.startUtc,
        b.endUtc,
        Math.max(params.bufferMin, b.bufferMin ?? 0),
      ),
    );
    slots.push({
      startUtc,
      endUtc,
      labelNy: formatNy(startUtc),
      available: !conflict,
    });
  }
  return slots;
}

// --- E11.04 Reusable scope templates by division ---

export const AGREEMENT_TEMPLATES: Record<
  Division,
  {
    milestones: string[];
    revisions: string;
    exclusions: string;
    dependencies: string;
    acceptanceCriteria: string;
    deliverables: string;
    rights: string;
    handoff: string;
  }
> = {
  Audio: {
    milestones: ["Deposit & booking confirmed", "Tracking session", "Mix/master review", "Final WAV handoff"],
    revisions: "Two focused revision rounds on mix notes; new recording booked separately.",
    exclusions: "Beat buyout exclusivity, extra studio hours, and third-party distribution fees.",
    dependencies: "Client supplies cleared backing track and lyrics prior to session.",
    acceptanceCriteria: "Delivered stereo WAV/MP3 matches agreed song scope and passes client playback check.",
    deliverables: "Agreed vocal takes and/or mixed + mastered WAV per selected package.",
    rights: "Client retains rights to their lyrics and vocals; licensed beats follow separate lease terms.",
    handoff: "Private download link with verified files and retention window; no forced studio lock-in.",
  },
  Visuals: {
    milestones: ["Deposit & creative brief", "Shoot day", "Selects / rough cut review", "Final export delivery"],
    revisions: "Two revision rounds on edit/grade notes before final master lock.",
    exclusions: "Studio rentals, permits, wardrobe/styling, travel outside NYC, and extra raw shoots.",
    dependencies: "Confirmed location permissions, talent schedule, and music clearance.",
    acceptanceCriteria: "High-resolution selects or master video meets agreed aspect ratio and delivery specs.",
    deliverables: "Agreed edited stills or graded final video export.",
    rights: "Client usage rights defined per agreement; portfolio display requires separate consent.",
    handoff: "Private high-resolution delivery with documented attribution and independent archive access.",
  },
  Web: {
    milestones: ["Deposit & scope lock", "Structure & design review", "Build & QA", "Launch & handoff"],
    revisions: "Two consolidated feedback rounds per milestone; added features require a change order.",
    exclusions: "Domain/hosting subscriptions, paid third-party SaaS, and ongoing content updates unless subscribed.",
    dependencies: "Client provides copy, approved media, domain access, and timely review.",
    acceptanceCriteria: "Responsive site passes desktop/mobile checks, working intake, and agreed route list.",
    deliverables: "Deployed site, repository access, and concise operating/handoff documentation.",
    rights: "Client owns custom project code/content upon full payment per agreement.",
    handoff: "Independent domain, hosting, and source ownership with optional maintenance plan.",
  },
  Systems: {
    milestones: ["Discovery & quote approval", "Prototype / integration", "Verification & safety checks", "Handoff"],
    revisions: "Scope changes recorded as explicit versioned change orders before implementation.",
    exclusions: "Ongoing API/provider fees, autonomous spending, and unapproved production changes.",
    dependencies: "Client supplies test accounts, redacted sample data, and explicit permission scope.",
    acceptanceCriteria: "Documented test run succeeds with rollback steps and explicit permission boundaries.",
    deliverables: "Configured workflow/integration, test notes, and rollback instructions.",
    rights: "Client controls their keys, accounts, and data; no hidden vendor lock-in.",
    handoff: "Documented operator transfer and credential rotation checklist.",
  },
};

// --- E11.07 Finance rollup (separated categories; never presented as tax advice) ---

export type LedgerRow = {
  division: string;
  category: LedgerCategory;
  amountCents: number;
};

export function summarizeLedger(rows: LedgerRow[]) {
  const sum = (cat: LedgerCategory, subset = rows) =>
    subset.filter((r) => r.category === cat).reduce((n, r) => n + r.amountCents, 0);
  const build = (subset: LedgerRow[]) => {
    const cashCollected = sum("cash_collected", subset);
    const earnedRevenue = sum("earned_revenue", subset);
    const taxes = sum("tax", subset);
    const refunds = sum("refund", subset);
    const directCosts = sum("direct_cost", subset);
    const obligations = sum("obligation", subset);
    const compensationDue = sum("compensation_due", subset);
    const compensationPaid = sum("compensation_paid", subset);
    const proposedAllocations = sum("proposed_allocation", subset);
    const netCash = cashCollected - refunds;
    const netOperatingEstimate =
      earnedRevenue - refunds - directCosts - obligations - compensationDue;
    return {
      cashCollected,
      earnedRevenue,
      taxes,
      refunds,
      netCash,
      directCosts,
      obligations,
      compensationDue,
      compensationPaid,
      proposedAllocations,
      netOperatingEstimate,
    };
  };
  const byDivision: Record<string, ReturnType<typeof build>> = {};
  for (const div of ["Audio", "Visuals", "Web", "Systems"]) {
    byDivision[div] = build(rows.filter((r) => r.division === div));
  }
  return {
    overall: build(rows),
    byDivision,
    disclaimer:
      "Operational figures separate cash collected, earned revenue, taxes, refunds, obligations, compensation, and proposals. Not certified profit, payroll, or tax advice.",
  };
}

// --- E11.08 Quiet hours (America/New_York 21:00–08:00) & notification templates ---

export function isNyQuietHours(utcIso: string): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: STUDIO_TIMEZONE,
    hour12: false,
    hour: "2-digit",
  }).formatToParts(new Date(utcIso));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
  return hour >= 21 || hour < 8;
}

export const NOTIFICATION_TEMPLATES = {
  booking_confirmation: "Booking confirmation",
  reminder: "Upcoming session reminder",
  quote_expiry: "Quote expiration notice",
  payment_due: "Payment due reminder",
  delivery_review: "Delivery ready for review",
  reschedule: "Reschedule update",
  owner_action: "Owner action required",
} as const;
