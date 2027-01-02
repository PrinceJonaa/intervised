import { createPortal } from "react-dom";
import { useRef, type ReactNode } from "react";
import { OrderFile } from "./OrderFile";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { Navigate } from "react-router";
import { serviceLink } from "../serviceMenu";
import { Availability, Times, type Hours } from "./Schedule";
import { Kicker } from "../ui";
import { offers, groups, extrasFor } from "../offers";
import { money, studioAction, useSessions } from "../studioSessions";
import { formatNy, type CatalogItem } from "../e11";
import { beatPack } from "../beat-pack";
import { credit, license, version } from "../license";
const storage = "intervised-orders-v1";
const saved = (): string[] => JSON.parse(localStorage.getItem(storage) || "[]");
export const store = (op: string, fields: Record<string, string> = {}) =>
  studioAction("store", { op, ...fields });

export default function Store() {
  const { pathname, search } = useLocation();
  const [q] = useSearchParams();
  const { state, catalog, store: settings } = useSessions();
  const items =
    state === "live" && settings
      ? catalog.filter((c) => Object.hasOwn(groups, c.slug))
      : offers;
  const slug =
    q.get("item") ||
    offers.find((i) => groups[i.slug] === q.get("group") && i.kind !== "addon")
      ?.slug;
  if (pathname === "/prices" && slug !== "step-dad") {
    const target = slug ? serviceLink(slug) : "/services";
    const rest = new URLSearchParams(q);
    rest.delete("item");
    rest.delete("group");
    return (
      <Navigate
        replace
        to={
          target + (rest.size ? (target.includes("?") ? "&" : "?") + rest : "")
        }
      />
    );
  }
  return (
    <div className="wrap page shop">
      <nav>
        <Link to="/services">Services</Link>
        <Link to="/availability">Availability</Link>
        <Link to="/orders">My orders</Link>
      </nav>
      {pathname === "/orders" ? (
        <Orders />
      ) : pathname === "/availability" ? (
        <Availability items={items} hours={settings || undefined} />
      ) : (
        <Checkout key={search} items={items} live={!!settings?.licensed} />
      )}
    </div>
  );
}
function PurchasePanel({
  children,
  item,
  due,
  start,
}: {
  children: ReactNode;
  item?: CatalogItem;
  due: number;
  start: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width:760px)");
    const update = () => setMobile(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  if (!item || !mobile) return <aside>{children}</aside>;
  const needsTime = item.durationMin > 0 && !start;
  return (
    <>
      {createPortal(
        <div className="service-dock">
          <button
            type="button"
            className="button"
            onClick={() => {
              if (needsTime) {
                document
                  .querySelector(".schedule")
                  ?.scrollIntoView({ block: "center" });
                return;
              }
              dialog.current?.showModal();
            }}
          >
            {needsTime ? "Choose a time" : "Checkout"} · {money(due)}
          </button>
        </div>,
        document.body,
      )}
      <dialog className="payment-sheet" ref={dialog} aria-label="Checkout">
        <button
          type="button"
          className="text-link"
          onClick={() => dialog.current?.close()}
        >
          Close
        </button>
        <h2>{item.name}</h2>
        {start && <p>{formatNy(start)} ET</p>}
        {children}
      </dialog>
    </>
  );
}
export function Checkout({
  item,
  items,
  live,
  hours,
  brief,
}: {
  brief?: { notes: string; change: (value: string) => void };
  hours?: Hours;
  item?: CatalogItem;
  items: CatalogItem[];
  live: boolean;
}) {
  const [q] = useSearchParams();
  const draft = useLocation().state;
  const reference = q.get("project");
  const project =
    reference === "heartz4sale"
      ? "Heartz4Sale"
      : reference === "black-boy-band"
        ? "Black Boy Band"
        : "";
  const incoming = item?.durationMin ? q.get("start") || "" : "";
  const [start, set] = useState(
    Number.isFinite(Date.parse(incoming)) ? incoming : "",
  );
  useEffect(() => key(""), [start, brief?.notes]);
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
    if (busy || !live || (item?.durationMin && !start)) return;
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
      {!item && (
        <>
          <Kicker>{version}</Kicker>
          <h1>Step Dad</h1>
        </>
      )}
      {item?.quoteOnly ? (
        <>
          <p className="lead">{item.summary}</p>
          <Link
            className="button"
            to={
              "/contact?topic=" +
              encodeURIComponent(
                item.name +
                  " from " +
                  money(total) +
                  (project ? " · Reference " + project : ""),
              )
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
                  <Times hours={hours} item={item} chosen={start} set={set} />
                )}
                {options.length > 0 && (
                  <>
                    <details>
                      <summary>Optional extras</summary>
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
                    </details>
                  </>
                )}
                <details>
                  <summary>Payment and revisions</summary>
                  <p>
                    {item.termsNote} External costs are separate. Balances are
                    due before delivery. Changes require studio confirmation.
                    Late payments require review.
                  </p>
                </details>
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
          <PurchasePanel item={item} due={due} start={start}>
            {beat && <h2>Free license</h2>}
            <div className="buyer">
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
            </div>
            {!beat && (
              <label>
                {item && groups[item.slug] === "Repairs"
                  ? "Website URL and issue"
                  : "Brief and share links"}
                <textarea
                  name="notes"
                  rows={2}
                  {...(brief
                    ? {
                        value: brief.notes,
                        onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) =>
                          brief.change(e.target.value),
                      }
                    : {
                        defaultValue:
                          draft?.notes ||
                          (project ? "Reference: " + project + " — " : ""),
                      })}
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
            {due !== total && (
              <p>
                Total {money(total)} · Balance {money(total - due)}
              </p>
            )}
            <label className="shop-check">
              <input type="checkbox" required />
              <span>
                I accept the{" "}
                {beat ? version + " license" : "scope and payment terms"} and{" "}
                <Link to="/terms" target="_blank">
                  site terms
                </Link>
                .{" "}
                <Link to="/privacy" target="_blank">
                  Privacy
                </Link>
              </span>
            </label>
            <div className="pay-bar">
              {" "}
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
            </div>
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
          </PurchasePanel>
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
