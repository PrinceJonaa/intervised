import { catalog as services } from "../src/catalog.ts";
import { settings } from "./hours.ts";
import type { Env } from "./worker.ts";
import { loadCatalog, publicAvailability } from "./e11.ts";
import { square, squareMode } from "./commercial.ts";
import { sendPushToPrincipal } from "./push.ts";
import { calendarEvent } from "./calendar.ts";
import { formatNy, type SlotWindow } from "../src/e11.ts";
import { extrasFor, groups } from "../src/offers.ts";
import { packs } from "../src/beat-pack.ts";
import { license, version, credit } from "../src/license.ts";
const reply = (data: object, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);
const clean = (x: unknown, max: number) =>
  typeof x === "string" && x.length <= max ? x.trim() : "";
const ny = (t: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(t));
const view =
  "SELECT o.id,o.name,o.email,o.notes,o.snapshot,o.total,o.due,o.refunded,o.status,o.created,o.delivery,o.change_request,b.start_utc,b.end_utc,b.status AS appointment FROM studio_orders o LEFT JOIN e11_bookings b ON b.id=o.booking ";
async function notify(env: Env, title: string, detail: string) {
  const [owners] = await env.DB.batch([
    env.DB.prepare("SELECT principal FROM studio_owners WHERE active=1"),
  ]);
  await Promise.allSettled(
    owners.results.map((o) =>
      sendPushToPrincipal(env, String(o.principal), {
        title,
        body: "Open Operations for details.",
        privateBody: detail,
        url: "/account",
      }),
    ),
  );
}
export async function orderAction(
  env: Env,
  digest: string,
  x: Record<string, unknown>,
  hash: (s: string) => Promise<string>,
) {
  const db = env.DB,
    p = (q: string) => db.prepare(q);
  if (x.op === "examples") {
    const [r] = await db.batch([
      p("SELECT * FROM studio_examples ORDER BY title"),
    ]);
    return reply({ items: r.results });
  }
  if (
    ["orders", "deliver", "example", "remove", "hours"].includes(String(x.op))
  ) {
    const owner = await p(
      "SELECT s.principal,f.active AS finance FROM member_sessions s JOIN studio_members m USING(principal) JOIN studio_owners o USING(principal) LEFT JOIN finance_access f USING(principal) WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1 AND o.active=1",
    )
      .bind(digest)
      .first();
    if (!owner) return fail("Owner access required.", 403);
    if (x.op === "hours") {
      const days = String(x.days),
        notice = Number(x.notice ?? 2),
        opens = Number(x.opens),
        closes = Number(x.closes);
      if (
        !/^[0-6]{0,7}$/.test(days) ||
        !Number.isInteger(notice) ||
        notice < 0 ||
        notice > 168 ||
        !Number.isInteger(opens) ||
        !Number.isInteger(closes) ||
        opens < 0 ||
        closes > 24 ||
        closes <= opens
      )
        return fail("Check opening and closing hours.");
      await db.batch([
        p(
          "INSERT OR REPLACE INTO store_hours(id,days,notice,opens,closes,licensed,actor) VALUES(1,?,?,?,?,?,?)",
        ).bind(
          days,
          notice,
          opens,
          closes,
          x.licensed === "yes" ? 1 : 0,
          String(owner.principal),
        ),
      ]);
    }
    if (x.op === "example") {
      const title = clean(x.title, 90),
        mix = clean(x.mix, 200),
        before = clean(x.before, 200),
        after = clean(x.after, 200),
        gain = Number(x.gain);
      if (
        !title ||
        !services.some(
          (s) => s.slug === x.service && s.division === x.division,
        ) ||
        (mix &&
          (x.division !== "Audio" ||
            mix === before ||
            mix === after ||
            !/^\/[a-z0-9_-][a-z0-9_/-]*\.(mp3|wav)$/i.test(mix))) ||
        before === after ||
        ![before, after].every((path) =>
          x.division === "Audio"
            ? /\.(mp3|wav)$/i.test(path)
            : /\.(webm|mp4)$/i.test(before)
              ? /\.(webm|mp4)$/i.test(path)
              : /\.(jpg|webp|png)$/i.test(path),
        ) ||
        !["Audio", "Visuals"].includes(String(x.division)) ||
        ![before, after].every(
          (s) =>
            /^\/[a-z0-9_/-]+\.(mp3|wav|webm|mp4|jpg|webp|png)$/i.test(s) &&
            !s.startsWith("//"),
        ) ||
        gain < 0 ||
        gain > 1 ||
        !Number.isFinite(gain)
      )
        return fail("Use local media paths and a gain from 0 to 1.");
      await db.batch([
        p("INSERT INTO studio_examples VALUES(?,?,?,?,?,?,?,?)").bind(
          crypto.randomUUID(),
          String(x.division),
          String(x.service),
          title,
          before,
          after,
          gain,
          mix || null,
        ),
      ]);
    }
    if (x.op === "remove")
      await db.batch([
        p("DELETE FROM studio_examples WHERE id=?").bind(String(x.id)),
      ]);
    if (x.op === "deliver") {
      const detail = clean(x.delivery, 3000);
      if (
        !detail ||
        !(await p(
          "UPDATE studio_orders SET delivery=?,status='delivered' WHERE id=? AND status IN ('paid','delivered') AND refunded=0 RETURNING id",
        )
          .bind(detail, String(x.id))
          .first())
      )
        return fail("Select a paid order and enter delivery information.");
    }
    const [r] = await db.batch([p(view + "ORDER BY o.created DESC LIMIT 100")]);
    const items =
      owner.finance === 1
        ? r.results
        : r.results.map((row) => {
            const data = JSON.parse(String(row.snapshot));
            return {
              id: row.id,
              name: row.name,
              email: row.email,
              notes: row.notes,
              delivery: row.delivery,
              change_request: row.change_request,
              start_utc: row.start_utc,
              appointment: row.appointment,
              status: row.status === "paid" ? "ready" : row.status,
              snapshot: JSON.stringify({
                name: data.name,
                items: data.items?.map(
                  (i: { name: string; summary: string }) => ({
                    name: i.name,
                    summary: i.summary,
                  }),
                ),
                tracks: data.tracks,
              }),
            };
          });
    const subscription = await p(
      "SELECT 1 FROM push_subscriptions WHERE principal=? AND revoked_at IS NULL",
    )
      .bind(String(owner.principal))
      .first();
    return reply({
      items,
      hours: await settings(env),
      push: !!subscription,
      calendar: !!env.GOOGLE_CALENDAR_ID,
    });
  }
  const token = clean(x.token, 64);
  if (!/^[a-f0-9]{64}$/.test(token)) return fail("Missing private order key.");
  const key = await hash(token);
  if (x.op === "read" || x.op === "change") {
    if (x.op === "change") {
      const msg = clean(x.message, 600);
      if (
        !msg ||
        !(await p(
          "UPDATE studio_orders SET change_request=? WHERE access_hash=? AND payment IS NOT NULL AND change_request IS NOT ? RETURNING id",
        )
          .bind(msg, key, msg)
          .first())
      )
        return fail("Request unchanged or unavailable.");
      await notify(
        env,
        "Order change requested",
        "Check schedule and delivery requests.",
      ).catch(() => {});
    }
    const order = await p(view + "WHERE o.access_hash=?")
      .bind(key)
      .first();
    return order ? reply({ order }) : fail("Order unavailable.", 404);
  }
  const name = clean(x.name, 110),
    email = clean(x.email, 200),
    notes = clean(x.notes, 2000),
    slug = clean(x.slug, 80),
    start = clean(x.start, 40),
    extras = clean(x.extras, 600).split(",").filter(Boolean);
  if (
    x.op !== "buy" ||
    !name ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    x.accept !== "yes"
  )
    return fail("Enter your name, email and accept the terms.");
  const intent = await hash(
    JSON.stringify([
      slug,
      start,
      extras,
      name,
      email,
      notes,
      x.percent,
      x.total,
      x.track,
    ]),
  );
  const mode = squareMode(env);
  let row = await p("SELECT * FROM studio_orders WHERE access_hash=?")
    .bind(key)
    .first();
  if (row && row.intent !== intent)
    return fail("Details changed. Start a new order.", 409);
  if (!row) {
    const id = crypto.randomUUID();
    if (slug === "step-dad") {
      if (!(await settings(env)).licensed)
        return fail("License release is pending producer clearance.", 409);
      const tracks = packs
        .find((b) => b.slug === slug)!
        .tracks.filter((t) => x.track === "all" || t.slug === x.track);
      if (!tracks.length || x.version !== version)
        return fail("Check the track and license edition.");
      const snapshot = JSON.stringify({
        name: "Step Dad",
        tracks,
        license,
        version,
        credit,
      });
      await db.batch([
        p(
          "INSERT INTO studio_orders(id,access_hash,intent,name,email,notes,snapshot,total,due,environment,status) VALUES(?,?,?,?,?,?,?,0,0,'free','licensed')",
        ).bind(id, key, intent, name, email, notes, snapshot),
      ]);
      return reply({ id });
    }
    if (
      mode === "offline" ||
      !env.SQUARE_WEBHOOK_KEY ||
      !env.SQUARE_WEBHOOK_URL
    )
      return fail("Checkout is temporarily unavailable.", 503);
    const catalog = await loadCatalog(env, false, true);
    const items = [slug, ...extras].map((s) =>
      catalog.find((c) => c.slug === s)!,
    );
    const [item] = items,
      percent = Number(x.percent);
    if (
      !item ||
      !Object.hasOwn(groups, slug) ||
      item.kind === "addon" ||
      new Set(extras).size !== extras.length ||
      extras.some((s) => !extrasFor(slug).some((a) => a.slug === s)) ||
      ![50, 100].includes(percent) ||
      items.some(
        (c) =>
          !c ||
          c.quoteOnly ||
          c.priceCents <= 0 ||
          !c.depositOptions.includes(percent) ||
          (c.effectiveFrom && Date.parse(c.effectiveFrom) > Date.now()) ||
          (c.effectiveTo && Date.parse(c.effectiveTo) <= Date.now()),
      )
    )
      return fail("Package unavailable. Refresh prices.", 409);
    const total = items.reduce(
      (n, c) =>
        n + c.priceCents + Math.round((c.priceCents * c.taxBps) / 10000),
      0,
    );
    if (String(total) !== x.total)
      return fail("Price changed. Refresh and review the total.", 409);
    const due = Math.ceil((total * percent) / 100),
      writes = [];
    if (item.durationMin) {
      const gap = Date.parse(start) - Date.now();
      if (!(
        gap >= (await settings(env)).notice * 3600000 && gap <= 30 * 86400000
      ))
        return fail("Select an available time within 30 days.");
      const res = await publicAvailability(
        new Request(
          "https://www.intervised.com/api/availability?store=1&date=" +
            ny(start) +
            "&duration=" +
            item.durationMin +
            "&buffer=" +
            item.bufferMin,
        ),
        env,
      );
      const slot: SlotWindow | undefined = (await res.json()).slots?.find(
        (s: SlotWindow) => s.available && s.startUtc === start,
      );
      if (!slot) return fail("Opening unavailable. Choose another time.", 409);
      writes.push(
        p(`INSERT INTO e11_bookings(id,service_slug,resource,kind,title,start_utc,end_utc,buffer_min,status,hold_expires,actor)
 SELECT ?,?,'studio-a','instant',?,?,?,?,'hold',unixepoch()+900,'store'
 WHERE NOT EXISTS(SELECT 1 FROM e11_bookings WHERE resource='studio-a' AND (status IN ('confirmed','rescheduled','blocked') OR (status='hold' AND hold_expires>unixepoch()))
 AND datetime(start_utc)<datetime(?,'+'||max(buffer_min,?)||' minutes') AND datetime(?)<datetime(end_utc,'+'||max(buffer_min,?)||' minutes'))`).bind(
          id,
          slug,
          item.name,
          start,
          slot.endUtc,
          item.bufferMin,
          slot.endUtc,
          item.bufferMin,
          start,
          item.bufferMin,
        ),
      );
    }
    const snapshot = JSON.stringify({
      name: item.name,
      items: items.map((c) => ({
        slug: c.slug,
        name: c.name,
        summary: c.summary,
        price: c.priceCents,
        terms: c.termsNote,
        version: c.version,
      })),
      percent,
    });
    writes.push(
      p(
        "INSERT INTO studio_orders(id,access_hash,intent,name,email,notes,snapshot,total,due,booking,environment,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,'pending')",
      ).bind(
        id,
        key,
        intent,
        name,
        email,
        notes,
        snapshot,
        total,
        due,
        item.durationMin ? id : null,
        mode,
      ),
    );
    try {
      await db.batch(writes);
    } catch {
      return fail(
        "Order changed or time taken. Check your orders and refresh.",
        409,
      );
    }
    row = await p("SELECT * FROM studio_orders WHERE access_hash=?")
      .bind(key)
      .first();
  }
  if (!row) return fail("Could not recover order.", 503);
  if (row.status !== "pending") return reply({ id: row.id });
  if (
    row.environment !== mode ||
    (row.booking &&
      !(await p(
        "SELECT id FROM e11_bookings WHERE id=? AND status='hold' AND hold_expires>unixepoch()",
      )
        .bind(String(row.id))
        .first()))
  )
    return fail("Checkout expired. Select another opening.", 409);
  if (row.checkout) return reply({ url: row.checkout });
  const { location } = await square(
    env,
    "locations/" + encodeURIComponent(env.SQUARE_LOCATION!),
  );
  if (
    location?.id !== env.SQUARE_LOCATION ||
    location.merchant_id !== env.SQUARE_MERCHANT ||
    location.status !== "ACTIVE" ||
    location.currency !== "USD" ||
    !location.capabilities?.includes("CREDIT_CARD_PROCESSING")
  )
    return fail("Merchant unavailable.", 503);
  const { payment_link: l } = await square(
    env,
    "online-checkout/payment-links",
    {
      idempotency_key: row.id,
      quick_pay: {
        name:
          "Intervised " + JSON.parse(String(row.snapshot)).name + " " + row.id,
        price_money: { amount: row.due, currency: "USD" },
        location_id: env.SQUARE_LOCATION,
      },
      checkout_options: {
        redirect_url: "https://www.intervised.com/orders?ref=" + row.id,
      },
    },
  );
  if (
    !l?.order_id ||
    !l.id ||
    !/^https:\/\/(square\.link|sandbox\.square\.link)\//.test(l.url) ||
    (mode === "production" && new URL(l.url).hostname !== "square.link")
  )
    return fail("Checkout unavailable.", 502);
  await db.batch([
    p(
      "UPDATE studio_orders SET square_order=?,checkout=? WHERE id=? AND status='pending'",
    ).bind(l.order_id, l.url, String(row.id)),
  ]);
  return reply({ url: l.url, id: row.id });
}

export async function settle(
  env: Env,
  order: string,
  payment: string,
  api = square,
) {
  const db = env.DB,
    p = (s: string) => db.prepare(s);
  const row = await p(
    "SELECT * FROM studio_orders WHERE square_order=? OR payment=?",
  )
    .bind(order || null, payment)
    .first();
  if (!row) return false;
  if (row.environment !== squareMode(env))
    throw Error("Payment environment mismatch");
  const { payment: r } = await api(
    env,
    "payments/" + encodeURIComponent(payment),
  );
  if (
    r?.status !== "COMPLETED" ||
    r.id !== payment ||
    r.location_id !== env.SQUARE_LOCATION ||
    r.order_id !== row.square_order ||
    r.amount_money?.amount !== row.due ||
    r.amount_money.currency !== "USD" ||
    (row.payment && row.payment !== payment)
  )
    throw Error("Payment mismatch");
  const id = String(row.id),
    refund = r.refunded_money?.amount || 0;
  const syncBooking = async () => {
    if (!env.GOOGLE_CALENDAR_ID || refund || row.refunded) return;
    const booking = await p(
      "SELECT start_utc,end_utc FROM e11_bookings WHERE id=? AND status='confirmed'",
    )
      .bind(id)
      .first();
    if (booking)
      await calendarEvent(
        env,
        id,
        String(booking.start_utc),
        String(booking.end_utc),
      );
  };
  if (row.payment) {
    if (refund)
      await db.batch([
        p(
          "UPDATE studio_orders SET refunded=max(refunded,?),status='review' WHERE id=?",
        ).bind(refund, id),
      ]);
    // Retry failed calendar writes on redelivery using the same Google event ID.
    await syncBooking();
    return true;
  }
  const [, updated] = await db.batch([
    p(
      "UPDATE e11_bookings SET status='confirmed',version=version+1,hold_expires=NULL WHERE id=? AND status='hold' AND hold_expires>unixepoch() AND ?=0",
    ).bind(id, refund),
    p(
      "UPDATE studio_orders SET payment=?,refunded=?,status=CASE WHEN ?>0 OR (booking IS NOT NULL AND NOT EXISTS(SELECT 1 FROM e11_bookings WHERE id=? AND status='confirmed')) THEN 'review' ELSE 'paid' END WHERE id=? AND payment IS NULL RETURNING status",
    ).bind(payment, refund, refund, id, id),
  ]);
  if (updated.results.length) {
    const b = await p("SELECT start_utc,end_utc FROM e11_bookings WHERE id=?")
      .bind(id)
      .first();
    await notify(
      env,
      updated.results[0].status === "paid"
        ? "Intervised payment received"
        : "Payment needs review",
      JSON.parse(String(row.snapshot)).name +
        (b ? " · " + formatNy(String(b.start_utc)) : ""),
    ).catch(() => {});
  }
  await syncBooking();
  return true;
}
