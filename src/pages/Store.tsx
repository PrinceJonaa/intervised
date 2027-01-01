import { OrderFile } from "./OrderFile";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { ArrowRight } from "lucide-react";
import { Kicker } from "../ui";
import { offers, groups, extrasFor } from "../offers";
import {
  money,
  nyDate,
  openings,
  studioAction,
  useSessions,
} from "../studioSessions";
import { formatNy, type CatalogItem, type SlotWindow } from "../e11";
import { beatPack } from "../beat-pack";
import { credit, license, version } from "../license";
const storage = "intervised-orders-v1";
const saved = (): string[] => JSON.parse(localStorage.getItem(storage) || "[]");
export const store = (op: string, fields: Record<string, string> = {}) =>
  studioAction("store", { op, ...fields });
const days = (n: number) => nyDate(new Date(Date.now() + n * 86400000));
const recurring = ["pass", "manage", "care", "rd"];
export default function Store() {
  const { pathname, search } = useLocation();
  const [q] = useSearchParams();
  const { state, catalog, store: settings } = useSessions();
  const items =
    state === "live" && settings
      ? catalog.filter((c) => Object.hasOwn(groups, c.slug))
      : offers;
  const slug = q.get("item"),
    item = items.find((c) => c.slug === slug && c.kind !== "addon");
  const category = q.get("group") || "Artist websites";
  const isBeat = slug === "step-dad";
  return (
    <div className="wrap page shop">
      <nav>
        <Link to="/prices">Prices</Link>
        <Link to="/availability">Availability</Link>
        <Link to="/orders">My orders</Link>
      </nav>
      {pathname === "/orders" ? (
        <Orders />
      ) : pathname === "/availability" ? (
        state === "live" && !settings?.scheduled ? (
          <>
            <h1>Studio availability</h1>
            <p>
              Paid booking hours are closed.{" "}
              <Link to="/booking">Request a studio time</Link>
            </p>
          </>
        ) : (
          <Availability key={search} items={items} />
        )
      ) : item || isBeat ? (
        <Checkout
          key={search}
          item={item}
          items={items}
          live={
            state === "live" &&
            !!settings &&
            (isBeat
              ? settings.licensed
              : !item?.durationMin || settings.scheduled)
          }
        />
      ) : (
        <>
          <Kicker>Intervised studio</Kicker>
          <h1>Studio rates</h1>
          {slug && (
            <p role="status">
              That service is unavailable. Explore the current menu.
            </p>
          )}
          <div className="shop-grid">
            <nav aria-label="Price categories">
              {[...new Set(Object.values(groups))]
                .filter((g) => g !== "Extras")
                .map((g) => (
                  <Link
                    key={g}
                    aria-current={category === g ? "page" : undefined}
                    to={"/prices?group=" + encodeURIComponent(g)}
                  >
                    {g}
                  </Link>
                ))}
              <Link to="/catalog/product/step-dad">Beat licensing</Link>
            </nav>
            <section>
              <h2>{category}</h2>
              {state === "offline" && (
                <p>Reference rates only. Reconnect for checkout.</p>
              )}
              {category === "Artist websites" && (
                <p>
                  Bring your own artwork and copy. We include a handoff guide.
                  Hosting and domain fees are separate. See{" "}
                  <Link to="/work/heartz4sale">Heartz4Sale</Link> and{" "}
                  <Link to="/work/black-boy-band">Black Boy Band</Link>.
                </p>
              )}
              {items
                .filter(
                  (c) => groups[c.slug] === category && c.kind !== "addon",
                )
                .map((c) => (
                  <Link
                    className="shop-line"
                    to={"/prices?item=" + c.slug}
                    key={c.slug}
                  >
                    <span>
                      <strong>{c.name}</strong>
                      <small>{c.summary}</small>
                    </span>
                    <span>
                      {c.quoteOnly ? "From " : ""}
                      {money(c.priceCents)}
                      {recurring.includes(c.slug) ? "/mo" : ""}{" "}
                      <ArrowRight size={16} aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              {category === "Artist websites" && (
                <Link
                  className="shop-line"
                  to="/contact?topic=Storefront%20expansion"
                >
                  Storefront expansion from $199
                </Link>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
function Availability({ items }: { items: CatalogItem[] }) {
  const [q] = useSearchParams();
  const slug = q.get("service") || "recording-1h";
  const item = items.find((i) => i.slug === slug);
  const [chosen, set] = useState("");
  return (
    <>
      <Kicker>New York · Eastern time</Kicker>
      <h1>Studio availability</h1>
      <p>
        Check bookable hours without signing in. Private appointments stay
        hidden. Studio hours may differ from personal availability.
      </p>
      <label>
        Time needed
        <select
          value={slug}
          onChange={(e) =>
            location.assign("/availability?service=" + e.target.value)
          }
        >
          {items
            .filter((i) => i.durationMin && !i.quoteOnly)
            .map((i) => (
              <option key={i.slug} value={i.slug}>
                {i.name} · {i.durationMin} min
              </option>
            ))}
        </select>
      </label>
      {item && <Times item={item} chosen={chosen} set={set} />}
      {chosen && item && (
        <Link
          className="button"
          to={"/prices?item=" + slug + "&start=" + encodeURIComponent(chosen)}
        >
          Book for {money(item.priceCents)}
        </Link>
      )}
    </>
  );
}
function Times({
  item,
  chosen,
  set,
}: {
  item: CatalogItem;
  chosen: string;
  set: (s: string) => void;
}) {
  const [date, day] = useState(() =>
    chosen ? nyDate(new Date(chosen)) : days(3),
  );
  const [slots, show] = useState<SlotWindow[]>([]);
  const [status, say] = useState("Checking openings…");
  useEffect(() => {
    const controller = new AbortController();
    openings(date, item, controller.signal, true)
      .then((rows) => {
        if (controller.signal.aborted) return;
        const free = rows.filter(
          (r) =>
            r.available &&
            Date.parse(r.startUtc) >= Date.now() + 48 * 3600000 &&
            Date.parse(r.startUtc) <= Date.now() + 30 * 86400000,
        );
        show(free);
        say(free.length ? "" : "No bookable openings. Try another day.");
        if (!free.some((r) => r.startUtc === chosen)) set("");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          set("");
          show([]);
          say("Calendar unavailable. Try another day or reload.");
        }
      });
    return () => controller.abort();
  }, [date, item, chosen, set]);
  return (
    <section>
      <label>
        New York date · {item.durationMin} minutes
        <input
          type="date"
          value={date}
          min={days(2)}
          max={days(30)}
          onChange={(e) => {
            show([]);
            set("");
            day(e.target.value);
            say("Checking openings…");
          }}
        />
      </label>
      <p role="status">{status || "Choose a start time in New York"}</p>
      <div className="shop-times">
        {slots.map((s) => (
          <button
            type="button"
            key={s.startUtc}
            aria-pressed={chosen === s.startUtc}
            onClick={() => set(s.startUtc)}
          >
            {new Date(s.startUtc).toLocaleTimeString("en-US", {
              hour: "numeric",
              minute: "2-digit",
              timeZone: "America/New_York",
            })}
          </button>
        ))}
      </div>
    </section>
  );
}
function Checkout({
  item,
  items,
  live,
}: {
  item?: CatalogItem;
  items: CatalogItem[];
  live: boolean;
}) {
  const [q] = useSearchParams();
  const draft = useLocation().state;
  const incoming = q.get("start") || "";
  const [start, set] = useState(
    Number.isFinite(Date.parse(incoming)) ? incoming : "",
  );
  const [extras, choose] = useState<string[]>([]);
  const [percent, pay] = useState(
    q.get("schedule") === "deposit_50" ? 50 : 100,
  );
  const [busy, wait] = useState(false),
    [error, say] = useState("");
  const [token, key] = useState("");
  const beat = !item;
  const track = q.get("track") || "all";
  const options = item
    ? items.filter(
        (i) =>
          extrasFor(item.slug).some((a) => i.slug === a.slug) && !i.quoteOnly,
      )
    : [];
  const lines = item
    ? [item, ...options.filter((o) => extras.includes(o.slug))]
    : [];
  const total = lines.reduce(
    (n, c) => n + c.priceCents + Math.round((c.priceCents * c.taxBps) / 10000),
    0,
  );
  const due = Math.ceil((total * percent) / 100);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    wait(true);
    say("");
    try {
      const t =
        token ||
        crypto.randomUUID().replaceAll("-", "") +
          crypto.randomUUID().replaceAll("-", "");
      key(t);
      localStorage.setItem(
        storage,
        JSON.stringify([t, ...saved().filter((k) => k !== t)]),
      );
      const r = await store("buy", {
        token: t,
        slug: item?.slug || "step-dad",
        total: String(total),
        percent: String(percent),
        track,
        version,
        extras: extras.join(","),
        start,
        name: String(f.get("name")),
        email: String(f.get("email")),
        notes: String(f.get("notes") || ""),
        accept: "yes",
      });
      location.assign(r.url || "/orders?ref=" + r.id);
    } catch (e) {
      say((e as Error).message);
      wait(false);
    }
  }
  return (
    <>
      <Kicker>{item ? groups[item.slug] : version}</Kicker>
      <h1>{item?.name || "Step Dad"}</h1>
      {item?.quoteOnly ? (
        <>
          <p className="lead">
            From {money(total)}
            {recurring.includes(item.slug) ? " per month" : ""}. {item.summary}
          </p>
          <Link
            className="button"
            to={
              "/contact?topic=" +
              encodeURIComponent(item.name + " from " + money(total))
            }
          >
            Confirm scope and milestones
          </Link>
        </>
      ) : (
        <form onSubmit={submit} className="shop-grid" onChange={() => key("")}>
          <section>
            {item ? (
              <>
                <p className="lead">{item.summary}</p>
                {item.durationMin > 0 && (
                  <Times item={item} chosen={start} set={set} />
                )}
                {options.length > 0 && (
                  <>
                    <h2>Optional extras</h2>
                    {options.map((o) => (
                      <label key={o.slug} className="shop-check">
                        <input
                          type="checkbox"
                          checked={extras.includes(o.slug)}
                          onChange={(e) =>
                            choose(
                              e.target.checked
                                ? [...extras, o.slug]
                                : extras.filter((a) => a !== o.slug),
                            )
                          }
                        />
                        {o.name} · {money(o.priceCents)}
                      </label>
                    ))}
                  </>
                )}
                <p>
                  {item.termsNote} External costs are separate. A deposit leaves
                  the balance due before final delivery. Request schedule
                  changes from My orders. A request does not cancel a booking or
                  trigger a refund.
                </p>
                {item.durationMin > 0 && (
                  <p>
                    Complete payment within 15 minutes. Late payments require
                    studio review.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="lead">
                  {track === "all"
                    ? "All five instrumentals"
                    : beatPack.tracks.find((t) => t.slug === track)?.title}{" "}
                  · {credit}
                </p>
                {license.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </>
            )}
          </section>
          <aside>
            <h2>{beat ? "Free license" : "Your order"}</h2>
            <label>
              {beat ? "Legal and artist name" : "Name"}
              <input
                name="name"
                defaultValue={draft?.name || ""}
                autoComplete="name"
                maxLength={110}
                required
              />
            </label>
            <label>
              Email
              <input
                name="email"
                defaultValue={draft?.email || ""}
                type="email"
                maxLength={200}
                autoComplete="email"
                required
              />
            </label>
            {!beat && (
              <label>
                Brief and share links
                <textarea
                  name="notes"
                  defaultValue={draft?.notes || ""}
                  maxLength={2000}
                  placeholder="Add references or a private file link. Never send passwords."
                />
              </label>
            )}
            {!beat && lines.every((l) => l.depositOptions.includes(50)) && (
              <label>
                Payment
                <select
                  value={percent}
                  onChange={(e) => pay(Number(e.target.value))}
                >
                  <option value={100}>In full</option>
                  <option value={50}>50% deposit</option>
                </select>
              </label>
            )}
            <p>
              Total {money(total)} · Balance after payment {money(total - due)}
            </p>
            <label className="shop-check">
              <input type="checkbox" required />I agree to the{" "}
              {beat ? version + " license" : "scope and payment terms"} and site
              terms.
            </label>
            <p>
              <Link to="/terms" target="_blank">
                Terms
              </Link>{" "}
              ·{" "}
              <Link to="/privacy" target="_blank">
                Privacy
              </Link>
            </p>
            <button
              className="button"
              disabled={!live || busy || !!(item?.durationMin && !start)}
            >
              {busy
                ? "Preparing…"
                : beat
                  ? "Accept and download"
                  : "Pay " + money(due) + " with Square"}
            </button>
            {!live && (
              <p>
                {beat ? (
                  "License release pending producer clearance."
                ) : (
                  <>
                    Online checkout unavailable.{" "}
                    <Link
                      to={
                        "/contact?topic=" +
                        encodeURIComponent(item?.name || "Booking")
                      }
                    >
                      Contact the studio
                    </Link>
                  </>
                )}
              </p>
            )}
            {error && <p role="alert">{error}</p>}
          </aside>
        </form>
      )}
    </>
  );
}
export type Order = {
  id: string;
  name: string;
  email: string;
  notes: string;
  snapshot: string;
  status: string;
  created: number;
  start_utc: string;
  end_utc: string;
  appointment: string;
  total: number;
  due: number;
  refunded: number;
  change_request: string;
  delivery: string;
};
function Orders() {
  const [tokens, list] = useState<string[]>([]);
  useEffect(() => list(saved()), []);
  return (
    <>
      <h1>My orders</h1>
      <p>
        Private receipts on this browser. Save your agreement before clearing
        site data. Contact the studio with your reference for help on a
        different device.
      </p>
      {tokens.map((t) => (
        <Receipt key={t} token={t} />
      ))}
      {!tokens.length && (
        <Link className="button" to="/prices">
          Explore studio rates
        </Link>
      )}
    </>
  );
}
function Receipt({ token }: { token: string }) {
  const [order, show] = useState<Order>(),
    [error, say] = useState("");
  useEffect(() => {
    let active = true,
      timer: number,
      count = 0;
    async function read() {
      try {
        const r = await store("read", { token });
        if (active) {
          show(r.order);
          if (r.order.status === "pending" && count++ < 6)
            timer = window.setTimeout(read, 5000);
        }
      } catch (e) {
        if (active) say((e as Error).message);
      }
    }
    void read();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [token]);
  if (!order)
    return error === "Order unavailable." ? null : (
      <p>{error || "Finding your order…"}</p>
    );
  const s = JSON.parse(order.snapshot);
  return (
    <article className="rule receipt">
      <h2>{s.name}</h2>
      <p>
        {order.id} · {new Date(order.created * 1000).toLocaleDateString()} ·{" "}
        {order.name}
      </p>
      <strong>
        {order.status === "pending"
          ? "Awaiting payment confirmation"
          : order.status === "review"
            ? "Payment under review. Contact the studio."
            : order.status}
      </strong>
      {order.start_utc && (
        <p>
          {formatNy(order.start_utc)} ·{" "}
          {order.appointment === "hold"
            ? "Appointment unconfirmed"
            : order.appointment}
        </p>
      )}
      {s.tracks ? (
        <>
          <h3>
            {s.version} · {s.credit}
          </h3>
          <p>License fee $0 · Intervised</p>
          <p>{s.tracks.map((t: { title: string }) => t.title).join(", ")}</p>
          {s.tracks.map((t: { slug: string; title: string }) => (
            <a
              key={t.slug}
              className="text-link"
              download
              href={"/beats/" + t.slug + ".mp3"}
            >
              {t.title} MP3{" "}
            </a>
          ))}
          {s.tracks.length === beatPack.tracks.length && (
            <a className="button" download href={beatPack.zip}>
              Download full pack
            </a>
          )}
          {s.license.map((l: string) => (
            <p key={l}>{l}</p>
          ))}
        </>
      ) : (
        <>
          {s.items.map((i: { name: string; summary: string }) => (
            <p key={i.name}>
              {i.name} · {i.summary}
            </p>
          ))}
          <p>
            Total {money(order.total)} · Checkout {money(order.due)} · Refunded{" "}
            {money(order.refunded)}
          </p>
          {order.status === "paid" && <OrderFile id={order.id} token={token} />}
          {order.delivery && <p className="handoff">{order.delivery}</p>}
          {order.change_request && <p>Requested · {order.change_request}</p>}
          {order.status !== "pending" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  show(
                    (
                      await store("change", {
                        token,
                        message: String(
                          new FormData(e.currentTarget).get("message"),
                        ),
                      })
                    ).order,
                  );
                  say("Request sent.");
                } catch (e) {
                  say((e as Error).message);
                }
              }}
            >
              <label>
                Request cancellation, rescheduling or support
                <input name="message" required maxLength={600} />
              </label>
              <button className="text-link">Send request</button>
            </form>
          )}
        </>
      )}
      <button
        className="text-link print-order"
        onClick={(e) => {
          const el = e.currentTarget.closest("article")!;
          el.classList.add("printing");
          window.print();
          el.classList.remove("printing");
        }}
      >
        Print or save PDF
      </button>
      <p role="status">{error}</p>
    </article>
  );
}
