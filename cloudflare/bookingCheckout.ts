import { square, squareMode } from "./commercial.ts";
import type { Env } from "./worker.ts";

type Api = typeof square;
type Input = Record<string, unknown>;
type Row = Record<string, unknown>;
type BookingPreview = (env: Env, digest: string, input: Input) => Promise<Response>;
const reply = (status: number, body: object = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
const idOf = (input: Input) => typeof input.id === "string" && /^bk_[a-f0-9]{16}$/.test(input.id) ? input.id : null;
const text = (value: unknown) => String(value ?? "");
const missingSchema = (error: unknown) => /no such table.*e11_paid_checkouts/i.test(String(error));

// The owner must supply actual written booking, rescheduling, cancellation and refund terms.
export function checkoutConfig(env: Env) {
  const mode = squareMode(env);
  const terms = env.E11_BOOKING_TERMS?.trim();
  if (env.E11_SELF_SERVICE_HOLDS !== "true" || env.E11_BOOKING_CHECKOUT !== "true" ||
      mode === "offline" || !env.SQUARE_LOCATION || !env.SQUARE_MERCHANT ||
      !env.SQUARE_WEBHOOK_KEY || !env.SQUARE_WEBHOOK_URL?.startsWith("https://") ||
      !terms || terms.length < 10 || terms.length > 2000) return null;
  const origin = env.E11_BOOKING_RETURN_ORIGIN || (mode === "production" ? "https://www.intervised.com" : "");
  try {
    if (new URL(origin).origin !== origin || !origin.startsWith("https://")) return null;
  } catch { return null; }
  if (mode === "production" ? origin !== "https://www.intervised.com" :
    ["https://www.intervised.com", "https://intervised.com", "https://intervised.vercel.app"].includes(origin)) return null;
  return { mode, merchant: env.SQUARE_MERCHANT, location: env.SQUARE_LOCATION, origin, terms };
}

const fields = "p.*, b.title, b.start_utc, b.end_utc, b.status AS booking_status, b.service_slug";
const from = " FROM e11_paid_checkouts p JOIN e11_bookings b ON b.id=p.booking_id ";
const scope = `EXISTS(SELECT 1 FROM e11_clients c JOIN member_sessions s ON s.principal=c.principal
  JOIN studio_members m ON m.principal=c.principal WHERE c.id=b.client_id
  AND c.merged_into IS NULL AND s.digest=? AND s.expires>unixepoch() AND m.active=1)`;
const rowFor = (env: Env, id: string) =>
  env.DB.prepare("SELECT " + fields + from + " WHERE p.booking_id=?").bind(id).first();
const clientRow = (env: Env, digest: string, id: string) =>
  env.DB.prepare("SELECT " + fields + from + " WHERE p.booking_id=? AND " + scope).bind(id, digest).first();

function safeUrl(value: unknown, mode: string) {
  try {
    const u = new URL(String(value));
    return u.protocol === "https:" && !u.username && !u.password && !u.port &&
      (mode === "production" ? u.hostname === "square.link" : ["square.link", "sandbox.square.link"].includes(u.hostname));
  } catch { return false; }
}

function view(row: Row, owner = false) {
  return {
    id: row.booking_id, state: row.state, bookingStatus: row.booking_status,
    service: row.title, startsAt: row.start_utc, endsAt: row.end_utc,
    schedule: row.schedule, totalCents: row.total_cents, dueCents: row.due_cents,
    balanceCents: Number(row.total_cents) - Number(row.due_cents),
    refundedCents: row.refunded_cents, terms: row.terms,
    checkoutUrl: row.state === "open" && safeUrl(row.checkout_url, text(row.environment)) ? row.checkout_url : null,
    ...(owner ? { environment: row.environment, notes: row.notes, orderId: row.order_id, paymentId: row.payment_id, updated: row.updated } : {}),
  };
}

export async function activeBookingCheckout(env: Env, digest: string) {
  try {
    const row = await env.DB.prepare("SELECT " + fields + from +
      " WHERE b.status='hold' AND b.hold_expires IS NULL AND " + scope + " ORDER BY p.created DESC LIMIT 1").bind(digest).first();
    return row ? view(row) : null;
  } catch (error) {
    // Older migration is compatible with the request-only flow. Do not hide other DB errors.
    if (missingSchema(error)) return null;
    throw error;
  }
}

function sameProvider(env: Env, row: Row) {
  return squareMode(env) === row.environment && env.SQUARE_MERCHANT === row.merchant && env.SQUARE_LOCATION === row.location;
}

async function openLink(env: Env, row: Row, api: Api) {
  if (row.state !== "creating") return row;
  if (!sameProvider(env, row)) throw Error("Checkout belongs to a different Square configuration.");
  // Never assume the provider remembers an old idempotency key indefinitely.
  if (Number(row.created) + 900 <= Math.floor(Date.now()/1000)) throw Error("Investigate the existing provider intent before retrying.");
  const locationId = text(row.location);
  const { location } = await api(env, "locations/" + encodeURIComponent(locationId));
  if (location?.id !== locationId || location.merchant_id !== row.merchant ||
      location.status !== "ACTIVE" || location.currency !== "USD" ||
      !location.capabilities?.includes("CREDIT_CARD_PROCESSING")) throw Error("Square location could not be verified.");
  // Durable, immutable payload and key: if the network response is lost, retry this exact intent.
  const id = text(row.booking_id);
  const name = "Intervised studio " + id;
  const { payment_link: link } = await api(env, "online-checkout/payment-links", {
    idempotency_key: "e11-" + id,
    quick_pay: { name, price_money: { amount: row.due_cents, currency: "USD" }, location_id: locationId },
    checkout_options: {
      allow_tipping: false,
      redirect_url: text(row.return_origin) + "/booking?checkout=" + encodeURIComponent(id),
    },
  });
  if (!link?.id || !link.order_id || !safeUrl(link.url, text(row.environment))) throw Error("Square link could not be verified.");
  await env.DB.prepare(`UPDATE e11_paid_checkouts SET state='open', link_id=?, order_id=?, checkout_url=?, updated=unixepoch()
    WHERE booking_id=? AND state='creating' RETURNING booking_id`).bind(link.id, link.order_id, link.url, id).first();
  return (await rowFor(env, id))!;
}

// Only an authenticated linked client with an unexpired hold and the precise reviewed
// quote/terms can start checkout. The D1 batch is atomic: the slot stops expiring before
// the link is created or revealed. No patient retry can create a second payable order.
export async function startBookingCheckout(env: Env, digest: string, input: Input, preview: BookingPreview, api: Api = square) {
  const id = idOf(input);
  const config = checkoutConfig(env);
  if (!id) return reply(400, { error: "Choose a reservation." });
  if (!config) return reply(503, { error: "Online payment is not enabled. Contact the studio." });
  let existing = await clientRow(env, digest, id);
  if (!existing) {
    const pre = await preview(env, digest, input);
    if (!pre.ok) return pre;
    const quote = await pre.json() as Row;
    if (!quote.checkoutEnabled || quote.terms !== config.terms || input.terms !== config.terms ||
        input.totalCents !== String(quote.totalCents) || input.dueCents !== String(quote.dueCents) ||
        input.startsAt !== quote.startsAt || input.endsAt !== quote.endsAt || input.bookingVersion !== String(quote.bookingVersion))
      return reply(409, { error: "Review the current amount and booking terms before continuing." });
    const notes = typeof input.notes === "string" && input.notes.length <= 1400 ? input.notes : "";
    const [saved] = await env.DB.batch([
      env.DB.prepare(`INSERT INTO e11_paid_checkouts(booking_id,environment,merchant,location,return_origin,schedule,total_cents,due_cents,terms,notes,state)
        SELECT b.id,?,?,?,?,?,?,?,?,?,'creating' FROM e11_bookings b
        WHERE b.id=? AND b.version=? AND b.start_utc=? AND b.end_utc=? AND b.kind='instant' AND b.status='hold' AND b.hold_expires>unixepoch() AND ${scope}
        ON CONFLICT(booking_id) DO NOTHING RETURNING booking_id`).bind(config.mode, config.merchant, config.location, config.origin,
        text(quote.schedule), Number(quote.totalCents), Number(quote.dueCents), config.terms, notes, id, Number(quote.bookingVersion), text(quote.startsAt),text(quote.endsAt), digest),
      env.DB.prepare(`UPDATE e11_bookings AS b SET hold_expires=NULL, policy_note='Square checkout pending; do not release before reconciliation',version=version+1,updated=unixepoch()
        WHERE b.id=? AND b.status='hold' AND b.hold_expires IS NOT NULL AND ${scope} AND EXISTS
        (SELECT 1 FROM e11_paid_checkouts p WHERE p.booking_id=b.id AND p.state='creating')
        RETURNING id`).bind(id, digest),
    ]);
    existing = await clientRow(env, digest, id);
    if (!existing || (!saved.results.length && existing.state === "creating" && existing.booking_status !== "hold"))
      return reply(409, { error: "The reservation changed. Choose another opening." });
  }
  if (existing.state === "creating") {
    try { existing = await openLink(env, existing, api); }
    catch { return reply(503, { error: "Checkout could not be opened. The time is protected. Resume this checkout rather than starting another.", checkout: view(existing) }); }
  }
  return reply(200, { checkout: view(existing) });
}

async function providerOrder(env: Env, row: Row, api: Api) {
  if (!sameProvider(env, row) || !row.order_id) throw Error("Square order is not ready for reconciliation.");
  const { order } = await api(env, "orders/" + encodeURIComponent(text(row.order_id)));
  if (order?.id !== row.order_id || order.location_id !== row.location) throw Error("Square order mismatch.");
  return order;
}

async function markUnpaidClosed(env: Env, row: Row) {
  const id = text(row.booking_id);
  await env.DB.batch([
    env.DB.prepare(`UPDATE e11_paid_checkouts SET state='cancelled',checkout_url=NULL,updated=unixepoch()
      WHERE booking_id=? AND state IN ('open','closing') AND payment_id IS NULL RETURNING booking_id`).bind(id),
    env.DB.prepare(`UPDATE e11_bookings SET status='cancelled',policy_note='Unpaid Square order cancelled',version=version+1,updated=unixepoch()
      WHERE id=? AND status='hold' AND hold_expires IS NULL AND EXISTS
      (SELECT 1 FROM e11_paid_checkouts WHERE booking_id=? AND state='cancelled') RETURNING id`).bind(id,id),
  ]);
  return (await rowFor(env,id))!;
}

async function applyPayment(env: Env, row: Row, paymentId: string, api: Api) {
  if (!sameProvider(env, row) || !row.order_id) throw Error("Square checkout configuration changed.");
  if (row.payment_id && row.payment_id !== paymentId) throw Error("Another payment is already associated with this reservation.");
  const { payment } = await api(env, "payments/" + encodeURIComponent(paymentId));
  if (payment?.id !== paymentId || payment.order_id !== row.order_id ||
      payment.location_id !== row.location || payment.status !== "COMPLETED" ||
      payment.amount_money?.currency !== "USD" || payment.amount_money.amount !== row.due_cents ||
      (payment.total_money && (payment.total_money.currency !== "USD" || payment.total_money.amount !== row.due_cents)))
    throw Error("Square payment does not match this reservation.");
  const refund = payment.refunded_money?.amount ?? 0;
  if (!Number.isSafeInteger(refund) || refund < Number(row.refunded_cents) || refund > Number(row.due_cents) ||
      (payment.refunded_money && payment.refunded_money.currency !== "USD"))
    throw Error("Square refund amount could not be verified.");
  const id = text(row.booking_id);
  // Payment facts are written once. A late/refunded payment is a review, never a false confirmation.
  // The two guarded writes commit atomically, including repeated manual checks and webhook delivery.
  await env.DB.batch([
    env.DB.prepare(`UPDATE e11_paid_checkouts SET
      state=CASE WHEN state='confirmed' THEN 'confirmed'
        WHEN state IN ('open','closing') AND ?=0 AND EXISTS
        (SELECT 1 FROM e11_bookings WHERE id=? AND status='hold' AND hold_expires IS NULL) THEN 'confirmed'
        ELSE 'review' END,
      payment_id=?,refunded_cents=?,checkout_url=NULL,updated=unixepoch()
      WHERE booking_id=? AND (payment_id IS NULL OR payment_id=?) AND refunded_cents<=? RETURNING booking_id`)
      .bind(refund,id,paymentId,refund,id,paymentId,refund),
    env.DB.prepare(`UPDATE e11_bookings SET status='confirmed',policy_note='Square initial payment independently verified',version=version+1,updated=unixepoch()
      WHERE id=? AND status='hold' AND hold_expires IS NULL AND EXISTS
      (SELECT 1 FROM e11_paid_checkouts WHERE booking_id=? AND state='confirmed' AND payment_id=?)
      RETURNING id`).bind(id,id,paymentId),
  ]);
  return (await rowFor(env,id))!;
}

async function reconcile(env: Env, row: Row, api: Api) {
  if (row.state === "creating" || row.state === "cancelled" || !row.order_id) return row;
  if (row.payment_id) return applyPayment(env,row,text(row.payment_id),api);
  const order = await providerOrder(env,row,api);
  const tenders = order.tenders ?? [];
  if (tenders.length === 0) {
    if (order.state === "CANCELED") return markUnpaidClosed(env,row);
    return row;
  }
  if (tenders.length !== 1 || !tenders[0].payment_id) throw Error("Order needs manual reconciliation.");
  return applyPayment(env,row,tenders[0].payment_id,api);
}

async function closeLink(env: Env, row: Row, api: Api) {
  if (row.state === "cancelled" || row.state === "confirmed" || row.state === "review") return row;
  if (row.state === "creating") throw Error("Recover the existing checkout before closing it.");
  if (!sameProvider(env,row) || !row.link_id) throw Error("Square link configuration changed.");
  const id = text(row.booking_id);
  // Suppress future link display before deletion. Reconcile already completed payments first.
  await env.DB.prepare(`UPDATE e11_paid_checkouts SET state='closing',updated=unixepoch()
    WHERE booking_id=? AND state='open' RETURNING booking_id`).bind(id).first();
  row = (await rowFor(env,id))!;
  if (row.state !== "closing") return row;
  let order = await providerOrder(env,row,api);
  if ((order.tenders ?? []).length) return reconcile(env,row,api);
  if (order.state !== "CANCELED") {
    const deleted = await api(env,"online-checkout/payment-links/" + encodeURIComponent(text(row.link_id)),undefined,true);
    if (deleted.id !== row.link_id || deleted.cancelled_order_id !== row.order_id) throw Error("Square link deletion was not verified.");
    order = await providerOrder(env,row,api);
  }
  if ((order.tenders ?? []).length) return reconcile(env,row,api);
  if (order.state !== "CANCELED") throw Error("Square order is not confirmed cancelled.");
  return markUnpaidClosed(env,row);
}

async function handleExisting(env: Env, row: Row, operation: string, api: Api, owner = false) {
  try {
    const updated = operation === "recover" ? await openLink(env,row,api) :
      operation === "close" ? await closeLink(env,row,api) : await reconcile(env,row,api);
    return reply(200, { checkout: view(updated,owner) });
  } catch {
    return reply(503, { error: "Square status is not verified. Do not pay again or release the time. Retry or contact the studio.", checkout: view((await rowFor(env,text(row.booking_id)))!,owner) });
  }
}

export async function checkBookingCheckout(env: Env, digest: string, input: Input, api: Api = square) {
  const id = idOf(input);
  const row = id && await clientRow(env,digest,id);
  return row ? handleExisting(env,row,"status",api) : reply(404,{error:"Sign in with the account that reserved this session."});
}
export async function closeBookingCheckout(env: Env, digest: string, input: Input, api: Api = square) {
  const id = idOf(input);
  const row = id && await clientRow(env,digest,id);
  return row ? handleExisting(env,row,"close",api) : reply(404,{error:"Reservation unavailable."});
}

// Called only after owner AND independent finance authorization in e11Owner.
export async function ownerBookingCheckout(env: Env, input: Input, api: Api = square) {
  const id = idOf(input);
  const row = id && await rowFor(env,id);
  if (!row) return reply(404,{error:"No Square checkout exists for this booking."});
  return handleExisting(env,row,input.operation === "bookingCheckoutRecover" ? "recover" :
    input.operation === "bookingCheckoutClose" ? "close" : "status",api,true);
}

// Called only after the existing HMAC + merchant checks. Unknown orders continue through
// the historic invoice webhook. Retryable provider failures must not acknowledge success.
export async function bookingPaymentEvent(env: Env, paymentId: string, orderId: string | null, api: Api = square) {
  let row: Row | null;
  try {
    row = await env.DB.prepare("SELECT " + fields + from +
      " WHERE p.payment_id=? OR p.order_id=?").bind(paymentId,orderId).first();
  } catch (error) {
    if (missingSchema(error)) return false;
    throw error;
  }
  if (!row) return false;
  await applyPayment(env,row,paymentId,api);
  return true;
}
