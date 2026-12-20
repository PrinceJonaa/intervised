import { totals, type Deal } from "../src/commercial.ts";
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
async function square(env: Env, path: string, body?: object) {
  check(
    env.SQUARE_SANDBOX_TOKEN && env.SQUARE_LOCATION,
    "Square Sandbox is not configured.",
  );
  const res = await fetch("https://connect.squareupsandbox.com/v2/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + env.SQUARE_SANDBOX_TOKEN,
      "Square-Version": "2026-12-16",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
  });
  check(res.ok, "Square Sandbox could not confirm this request.");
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
    return {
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
  check(!d.cancelled || a === "verify", "This agreement is cancelled.");
  if (a === "cancel") {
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
  if (a === "invoice") {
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
    check(t.net >= d.deposit, "Verify the deposit before booking.");
    check(
      !d.delivery &&
        Date.parse(p.end) > Date.parse(p.start) &&
        p.start.endsWith("Z") &&
        p.end.endsWith("Z"),
      "Check booking times.",
    );
    d.start = new Date(p.start).toISOString();
    d.end = new Date(p.end).toISOString();
    d.project = field(p.project, 150);
  } else if (a === "deliver") {
    check(d.project && !d.delivery, "Book a project first.");
    d.delivery = field(p.delivery);
  } else {
    const b = d.bills.find((x) => x.number === p.number);
    check(b, "Unknown invoice.");
    if (a === "checkout") {
      check(!b.order && !b.payment, "Link already created.");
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
      b.order = l.order_id;
      b.url = l.url;
    } else if (a === "verify") {
      const id = field(p.payment, 100);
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
      redirect: "error",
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
