import { prerequisites } from "../src/commercial.ts";
import {
  balances,
  categories,
  type Entry,
  totals,
  type Deal,
} from "../src/commercial.ts";
import type { Env } from "./worker.ts";
type Input = Record<string, string>;
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
function field(s: string, max = 1200) {
  check(
    typeof s === "string" && s.trim() && s.length <= max,
    "Complete all required fields.",
  );
  return s.trim();
}
function cents(s: string) {
  check(
    typeof s === "string" && /^\d{1,8}(\.\d{1,2})?$/.test(s),
    "Enter a USD amount with at most two decimals.",
  );
  const [a, b = ""] = s.split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
}
export function squareMode(env: Env) {
  if (!env.SQUARE_LOCATION) return "offline";
  if (env.SQUARE_ENVIRONMENT === "production")
    return env.SQUARE_PRODUCTION_TOKEN && env.SQUARE_MERCHANT ? "production" : "offline";
  if (env.SQUARE_ENVIRONMENT && env.SQUARE_ENVIRONMENT !== "sandbox") return "offline";
  return env.SQUARE_SANDBOX_TOKEN ? "sandbox" : "offline";
}

export async function square(env: Env, path: string, body?: object, remove = false) {
  const mode = squareMode(env);
  check(mode !== "offline", "Square checkout is not configured.");
  const live = mode === "production";
  const base = live ? "https://connect.squareup.com/v2/" : "https://connect.squareupsandbox.com/v2/";
  const res = await fetch(base + path, {
    method: remove ? "DELETE" : body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + (live ? env.SQUARE_PRODUCTION_TOKEN : env.SQUARE_SANDBOX_TOKEN),
      "Square-Version": "2026-12-16",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
    redirect: "manual",
  });
  check(res.ok, "Square could not confirm this request. Check the connection and invoice before retrying.");
  return res.json();
}

export async function transition(
  old: Deal | undefined,
  p: Input,
  env: Env,
  api = square,
): Promise<Deal> {
  const a = p.step;
  if (a === "quote") {
    check(
      !old?.acceptance && !old?.cancelled,
      "Accepted or cancelled terms are locked.",
    );
    const total = cents(p.total),
      deposit = cents(p.deposit);
    check(total > 0 && deposit <= total, "Check the quote and deposit.");
    check(!p.allowance || /^\d{1,6}$/.test(p.allowance), "Invalid allowance.");
    return {
      allowance: Number(p.allowance || 0),
      used: 0,
      receipt: p.receipt,
      version: (old?.version ?? 0) + 1,
      revision: (old?.revision ?? 0) + 1,
      scope: field(p.scope),
      terms: field(p.terms),
      total,
      deposit,
      bills: [],
    };
  }
  check(old, "Create a quote first.");
  const d = structuredClone(old);
  d.version++;
  check(
    !d.cancelled || a === "verify" || a === "entry",
    "This agreement is cancelled.",
  );
  check(
    !d.closed || ["verify", "entry", "handoff", "closeLink"].includes(a),
    "Project closed.",
  );
  if (a === "cancel") {
    check(
      !d.bills.some((b) => b.url && !b.payment && !b.closed),
      "Close open Square links first.",
    );
    d.cancelled = field(p.reason);
    return d;
  }
  if (a === "accept") {
    check(!d.acceptance, "Already accepted.");
    d.acceptance = field(p.acceptance);
    return d;
  }
  check(d.acceptance, "Record acceptance first.");
  const t = totals(d);
  if (a === "resource") {
    const reference = field(p.reference, 120);
    const prior = d.resources?.filter((r) => r.reference === reference).at(-1);
    const state =
      prior?.state === "Offered"
        ? "Received"
        : prior?.state === "Received"
          ? "Used"
          : prior
            ? ""
            : "Offered";
    check(
      !d.ended && state && state === p.state,
      "Record offer, receipt and use in order.",
    );
    (d.resources ??= []).push({
      reference,
      state,
      evidence: field(p.evidence),
      dependency: prior?.dependency ?? field(p.dependency),
    });
  } else if (a === "change") {
    const kind = p.kind;
    check(
      !d.ended && ["Use", "Extra", "Renew", "End"].includes(kind),
      "Check the service term.",
    );
    const units = kind === "End" ? 0 : Number(field(p.units, 6));
    check(
      kind === "End" || (Number.isSafeInteger(units) && units > 0),
      "Enter service units.",
    );
    const amount = kind === "Extra" || kind === "Renew" ? cents(p.amount) : 0;
    const approval = field(p.approval);
    check(
      !d.changes?.some((c) => c.approval === approval),
      "Duplicate evidence.",
    );
    if (kind === "Use") {
      check(
        (d.used ?? 0) + units <= (d.allowance ?? 0),
        "No allowance. Approve extra scope first.",
      );
      d.used = (d.used ?? 0) + units;
    } else if (kind === "End") d.ended = true;
    else {
      d.allowance = (d.allowance ?? 0) + units;
      d.total += amount;
      d.revision++;
    }
    (d.changes ??= []).push({
      kind,
      units,
      amount,
      approval,
      scope: field(p.scope),
    });
  } else if (a === "entry") {
    const category = field(p.category, 40) as Entry["category"];
    const reference = field(p.reference, 120);
    check(
      categories.includes(category) &&
        !d.entries?.some((e) => e.reference === reference),
      "Unknown category or duplicate reference.",
    );
    const amount = cents(p.amount);
    check(amount > 0, "Enter a positive amount.");
    (d.entries ??= []).push({
      category,
      amount,
      evidence: field(p.evidence),
      reference,
    });
    const b = balances(d);
    if (category.endsWith("proposal") || category === "Restricted")
      check(b.available >= 0, "This exceeds uncommitted collections.");
    if (category === "Earned")
      check(b.earned! <= d.total, "Check earned amount.");
    if (category === "Chargeback")
      check(b.reversed <= t.net, "Check collection amount.");
  } else if (a === "handoff") {
    check(d.delivery && !d.handoff, "Record delivery before handoff.");
    d.handoff = {
      artifacts: field(p.artifacts),
      rights: field(p.rights),
      instructions: field(p.instructions),
      operator: field(p.operator, 200),
    };
  } else if (a === "invoice") {
    const amount = cents(p.amount);
    check(
      amount > 0 && amount <= d.total - t.invoiced,
      "Invoice exceeds remaining scope.",
    );
    check(
      /^\d{4}-\d\d-\d\d$/.test(p.due) &&
        !isNaN(Date.parse(p.due)) &&
        new Date(p.due).toISOString().startsWith(p.due),
      "Check the due date.",
    );
    d.bills.push({
      number: d.receipt + "-" + (d.bills.length + 1),
      amount,
      due: p.due,
      refund: 0,
    });
  } else if (a === "book") {
    check(!d.ended, "Term ended.");
    check(env.SQUARE_ENVIRONMENT !== "production" || !d.bills.some(b => b.payment && b.environment !== "production"),
      "Test payments cannot secure a live booking.");
    check(
      t.net - balances(d).reversed >= d.deposit,
      "Verify the deposit before booking.",
    );
    check(
      !d.started &&
        !d.delivery &&
        Date.parse(p.end) > Date.parse(p.start) &&
        p.start.endsWith("Z") &&
        p.end.endsWith("Z"),
      "Check booking times.",
    );
    delete d.readiness;
    d.start = new Date(p.start).toISOString();
    d.end = new Date(p.end).toISOString();
    d.project = field(p.project, 150);
  } else if (a === "ready") {
    check(d.project && !d.delivery && !d.ended, "Book active work first.");
    d.readiness = Object.fromEntries(
      prerequisites.map((k) => [k, field(p[k], 400)]),
    );
    delete d.blocked;
  } else if (a === "block") {
    check(d.project && !d.delivery, "Choose active work.");
    d.blocked = field(p.reason);
    delete d.readiness;
  } else if (a === "startWork") {
    check(
      d.readiness &&
        !d.started &&
        !d.delivery &&
        !d.ended &&
        !d.blocked &&
        t.net - balances(d).reversed >= d.deposit,
      "Confirm readiness and deposit first.",
    );
    d.started = new Date().toISOString();
  } else if (a === "verifyDelivery") {
    check(d.delivery && !d.verified, "Record delivery first.");
    d.verified = field(p.evidence);
  } else if (a === "closeProject") {
    check(d.verified, "Verify delivery first.");
    d.closed = new Date().toISOString();
  } else if (a === "deliver") {
    check(
      d.project && d.started && d.readiness && !d.blocked && !d.delivery,
      "Start ready work first.",
    );
    d.delivery = field(p.delivery);
  } else {
    const b = d.bills.find((x) => x.number === p.number);
    check(b, "Unknown invoice.");
    const live = squareMode(env) === "production";
    const environment = live ? "production" : "sandbox";
    if (b.order) check((b.environment ?? "sandbox") === environment, "Invoice belongs to another Square environment.");
    if (a === "checkout" || a === "liveCheckout") {
      check(live === (a === "liveCheckout"), "Refresh to check the current Square environment.");
      check(!b.order && !b.payment, "Link already created.");
      if (live) {
        check(!d.ended && !b.closed && b.amount > 0 && !d.bills.some(x => x.order && x.environment !== "production"),
          "Use a current production agreement.");
        const {location} = await api(env, "locations/" + encodeURIComponent(env.SQUARE_LOCATION!));
        check(location?.id === env.SQUARE_LOCATION && location.merchant_id === env.SQUARE_MERCHANT &&
          location.status === "ACTIVE" && location.currency === "USD" &&
          location.capabilities?.includes("CREDIT_CARD_PROCESSING"), "Verify the Square merchant and active USD location.");
      }
      const { payment_link: l } = await api(
        env,
        "online-checkout/payment-links",
        {
          idempotency_key: b.number + "-" + b.amount,
          quick_pay: {
            name: "Intervised " + b.number,
            price_money: { amount: b.amount, currency: "USD" },
            location_id: env.SQUARE_LOCATION,
          },
        },
      );
      check(
        l?.order_id && l.url?.startsWith("https://"),
        "Incomplete Square response.",
      );
      if (live) {
        const url = new URL(l.url);
        check(l.id && url.origin === "https://square.link" && !url.username && !url.password,
          "Unexpected Square checkout destination.");
      }
      b.environment = environment;
      b.linkId = l.id;
      b.order = l.order_id;
      b.url = l.url;
    } else if (a === "closeLink") {
      check(
        b.url && !b.payment && !b.closed && b.linkId,
        "Check this link in Square first.",
      );
      const closed = await api(
        env,
        "online-checkout/payment-links/" + encodeURIComponent(b.linkId),
        undefined,
        true,
      );
      check(
        closed?.id === b.linkId && closed.cancelled_order_id === b.order,
        "Could not confirm closure.",
      );
      b.closed = true;
      delete b.url;
    } else if (a === "verify" || a === "refreshPayment") {
      let payment = p.payment;
      if (a === "refreshPayment") {
        check(b.order, "Create checkout first.");
        payment = b.payment || "";
        if (!payment) {
          const {order} = await api(env, "orders/" + encodeURIComponent(b.order));
          check(order?.id === b.order && order.location_id === env.SQUARE_LOCATION, "Square order mismatch.");
          const tenders = order.tenders ?? [];
          check(tenders.length === 1 && tenders[0].payment_id, "No single completed payment found. Check Square before paying again.");
          payment = tenders[0].payment_id;
        }
      }
      const id = field(payment, 100);
      check(
        b.order && (!b.payment || b.payment === id),
        "Check payment reference.",
      );
      const { payment: m } = await api(
        env,
        "payments/" + encodeURIComponent(id),
      );
      check(
        m?.id === id &&
          m.status === "COMPLETED" &&
          m.order_id === b.order &&
          m.location_id === env.SQUARE_LOCATION &&
          m.amount_money?.currency === "USD" &&
          m.amount_money.amount === b.amount,
        "Square payment does not match this invoice.",
      );
      const refund = m.refunded_money?.amount ?? 0;
      check(
        Number.isSafeInteger(refund) &&
          refund >= b.refund &&
          refund <= b.amount &&
          (!m.refunded_money || m.refunded_money.currency === "USD"),
        "Invalid refund.",
      );
      if (b.payment && refund === b.refund) return old;
      b.payment = id;
      b.paidAt = m.created_at;
      b.refund = refund;
      if (m.receipt_url?.startsWith("https://")) b.receiptUrl = m.receipt_url;
    } else throw Error("Unknown commercial action.");
  }
  return d;
}
export async function mirror(d: Deal, env: Env) {
  check(
    env.REPORTING_REF &&
      /^[a-z0-9]{20}$/.test(env.REPORTING_REF) &&
      env.REPORTING_SECRET,
    "Supabase reporting is not configured.",
  );
  const { invoiced, received, refunded } = totals(d);
  const res = await fetch(
    "https://" +
      env.REPORTING_REF +
      ".supabase.co/rest/v1/studio_commercial_versions",
    {
      method: "POST",
      redirect: "manual",
      headers: {
        apikey: env.REPORTING_SECRET,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates,return=minimal",
      },
      body: JSON.stringify({
        receipt: d.receipt,
        version: d.version,
        currency: "USD",
        quoted: d.total,
        accepted: !!d.acceptance,
        invoiced,
        received,
        refunded,
        delivered: !!d.delivery,
        cancelled: !!d.cancelled,
      }),
    },
  );
  check(res.ok, "Supabase sync failed.");
}
