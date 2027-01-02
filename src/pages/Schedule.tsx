import { createPortal } from "react-dom";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { key, send, Modal, useInteractive } from "../ui";
import { nyDate, openings, money } from "../studioSessions";
import { serviceLink } from "../serviceMenu";
import type { CatalogItem, SlotWindow } from "../e11";
const plus = (n: number, day = nyDate()) =>
  new Date(Date.parse(day + "T12:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
const label = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "America/New_York",
  });
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
const weekday = (date: string) => new Date(date + "T12:00:00Z").getUTCDay();
export type Hours = {
  days: string;
  open: number;
  close: number;
  notice: number;
};
export const standard: Hours = {
  days: "12345",
  open: 10,
  close: 20,
  notice: 2,
};
const requested = (date: string, h: Hours) =>
  !h.days.includes(String(weekday(date)));
function firstDate(hours: Hours, duration: number) {
  const now = new Date(Date.now() + (hours.notice + duration / 60) * 3600000);
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "America/New_York",
    }).format(now),
  );
  for (let n = hour >= hours.close ? 1 : 0; n < 8; n++)
    if (!requested(plus(n, nyDate(now)), hours)) return plus(n, nyDate(now));
  return plus(0);
}
function RequestTime({ date, title }: { date: string; title: string }) {
  const [open, toggle] = useState(false),
    [receipt, done] = useState(""),
    [busy, lock] = useState(false),
    [error, say] = useState("");
  const [id] = useState(() => key());
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    const f = new FormData(e.currentTarget),
      schedule = date + " " + f.get("time") + " ET";
    lock(true);
    try {
      const r = await send("/api/intake", {
        id,
        slug: "recording-session",
        revision: 1,
        name: f.get("name"),
        email: f.get("email"),
        website: "",
        schedule,
        details: title + " · " + schedule + " · " + f.get("notes"),
      });
      done(r.receipt);
    } catch {
      say("The request could not be sent. Check your details and retry.");
    } finally {
      lock(false);
    }
  }
  return receipt ? (
    <p role="status">
      Request received · {receipt}. Awaiting studio confirmation.
    </p>
  ) : (
    <>
      <button type="button" className="text-link" onClick={() => toggle(true)}>
        Request a time
      </button>
      {open &&
        createPortal(
          <Modal label="Request a time" onClose={() => toggle(false)}>
            <div className="shop time-request">
              <h2>{label(date)} · New York</h2>
              <p>{title} · By request. We'll confirm before payment.</p>
              <form id="request-time" onSubmit={submit}>
                <label>
                  Preferred time
                  <input name="time" type="time" required />
                </label>
                <label>
                  Name
                  <input
                    name="name"
                    autoComplete="name"
                    maxLength={100}
                    required
                  />
                </label>
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                  />
                </label>
                <label>
                  Notes
                  <input name="notes" maxLength={1200} />
                </label>
                <button className="button" disabled={busy}>
                  Send request
                </button>
                {error && <p role="alert">{error}</p>}
              </form>
            </div>
          </Modal>,
          document.body,
        )}
    </>
  );
}
function useDay(date: string, item: CatalogItem, skip: boolean, hours: Hours) {
  const [state, update] = useState<{
    date: string;
    rows: SlotWindow[];
    error?: boolean;
  }>();
  useEffect(() => {
    if (skip) return;
    const ctrl = new AbortController();
    openings(date, item, ctrl.signal, true)
      .then((rows) => {
        if (!ctrl.signal.aborted)
          update({
            date,
            rows: rows
              .filter((s) => {
                const minute = (t: string) => {
                  const d = new Date(t);
                  const [h, m] = new Intl.DateTimeFormat("en-US", {
                    timeZone: "America/New_York",
                    hour: "2-digit",
                    minute: "2-digit",
                    hourCycle: "h23",
                  })
                    .format(d)
                    .split(":")
                    .map(Number);
                  return h * 60 + m;
                };
                return (
                  minute(s.startUtc) >= hours.open * 60 &&
                  minute(s.endUtc) <= hours.close * 60
                );
              })
              .map((s) => ({
                ...s,
                available:
                  s.available &&
                  Date.parse(s.startUtc) > Date.now() + hours.notice * 3600000,
              })),
          });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) update({ date, rows: [], error: true });
      });
    return () => ctrl.abort();
  }, [date, item, skip, hours]);
  return state?.date === date ? state : undefined;
}
export function Times({
  item,
  chosen,
  set,
  hours = standard,
}: {
  item: CatalogItem;
  chosen: string;
  set: (s: string) => void;
  hours?: Hours;
}) {
  const [date, day] = useState(() =>
    chosen ? nyDate(new Date(chosen)) : firstDate(hours, item.durationMin),
  );
  const closed = requested(date, hours),
    res = useDay(date, item, closed, hours);
  const [stale, warn] = useState(false);
  useEffect(() => {
    if (
      chosen &&
      (closed ||
        (res && !res.rows.some((r) => r.available && r.startUtc === chosen)))
    ) {
      set("");
      warn(true);
    }
  }, [res, chosen, set, closed]);
  const free = res?.rows.filter((r) => r.available);
  return (
    <div className="schedule">
      <label>
        New York date · {item.durationMin} minutes
        <input
          type="date"
          value={date}
          min={plus(0)}
          max={plus(30)}
          onChange={(e) => {
            if (e.target.value) {
              day(e.target.value);
              set("");
              warn(false);
            }
          }}
        />
      </label>
      {stale && (
        <p role="alert">That opening is unavailable. Choose another time.</p>
      )}
      {closed ? (
        <>
          <p>By request · {label(date)}</p>
          <RequestTime key={date} date={date} title={item.name} />
        </>
      ) : !res ? (
        <p>Checking openings…</p>
      ) : res.error ? (
        <p role="alert">Calendar unavailable. Please try again.</p>
      ) : !free?.length ? (
        <p>No openings. Choose another date.</p>
      ) : (
        <div className="shop-times">
          {free.map((s) => (
            <button
              type="button"
              key={s.startUtc}
              aria-pressed={chosen === s.startUtc}
              onClick={() => {
                set(s.startUtc);
                warn(false);
              }}
            >
              {clock(s.startUtc)}
            </button>
          ))}
        </div>
      )}
      <small>
        {hours.notice} hours’ notice · 15-minute hold during payment
      </small>
    </div>
  );
}
function Day({
  date,
  item,
  hours,
}: {
  date: string;
  item: CatalogItem;
  hours: Hours;
}) {
  const byRequest = requested(date, hours),
    res = useDay(date, item, byRequest, hours);
  return (
    <section className="week-day">
      <h2>{label(date)}</h2>
      {byRequest ? (
        <RequestTime date={date} title="Studio time" />
      ) : !res ? (
        <p>Checking…</p>
      ) : res.error ? (
        <p>Calendar unavailable</p>
      ) : (
        <div className="slots">
          {res.rows.map((r) =>
            r.available ? (
              <Link
                key={r.startUtc}
                to={
                  serviceLink(item.slug) +
                  "&start=" +
                  encodeURIComponent(r.startUtc)
                }
              >
                {clock(r.startUtc)}
              </Link>
            ) : (
              <span key={r.startUtc} title="Unavailable">
                {clock(r.startUtc)}
              </span>
            ),
          )}
          {!res.rows.length && <p>No openings</p>}
        </div>
      )}
    </section>
  );
}
export function Availability({
  items,
  hours = standard,
}: {
  items: CatalogItem[];
  hours?: Hours;
}) {
  const [period, view] = useState(1);
  const ready = useInteractive();
  const item = items.find((i) => i.slug === "recording-1h");
  const monday = 1 - (weekday(plus(0)) || 7);
  const dates =
    period === 0
      ? [plus(0)]
      : Array.from({ length: 7 }, (_, i) =>
          plus(i + monday + (period === 2 ? 7 : 0)),
        ).filter((d) => d >= plus(0));
  return (
    <>
      <h1>Studio availability</h1>
      {hours.days === "12345" && hours.open === 10 && hours.close === 20 && (
        <p>
          Monday–Friday · 10 AM–8 PM ET
          <br />
          Weekends by request
        </p>
      )}
      <p>
        Select an opening for a one-hour session
        {item ? " · " + money(item.priceCents) : ""}. Crossed-out times are
        unavailable.
      </p>
      <div className="tabs">
        {["Today", "This week", "Next week"].map((v, i) => (
          <button key={v} aria-pressed={i === period} onClick={() => view(i)}>
            {v}
          </button>
        ))}
      </div>
      {item && ready ? (
        dates.map((date) => (
          <Day key={date} date={date} item={item} hours={hours} />
        ))
      ) : (
        <p>Checking the studio calendar…</p>
      )}
      <Link className="text-link" to="/services/recording-session">
        Choose a different session length
      </Link>
    </>
  );
}
