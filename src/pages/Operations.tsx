import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { formatNy, nyLocalToUtcIso, type CatalogItem } from "../e11";
import { BarBreakdownChart } from "../components/AdminCharts";
import { exportCsv } from "../components/AdminTable";
import { useOnlineStatus } from "../pwa";

const money = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );

type Section =
  | "Home"
  | "Schedule"
  | "Catalog"
  | "Clients"
  | "Agreements"
  | "Finance"
  | "Comms";

const sections: Section[] = [
  "Home",
  "Schedule",
  "Catalog",
  "Clients",
  "Agreements",
  "Finance",
  "Comms",
];

async function e11Call(operation: string, fields: Record<string, unknown> = {}) {
  const res = await fetch("/api/session", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action: "e11", operation }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Request failed.") as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return data;
}

export function Operations() {
  const online = useOnlineStatus();
  const [section, setSection] = useState<Section>("Home");
  const [scheduleView, setScheduleView] = useState<"list" | "calendar">("calendar");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [overview, setOverview] = useState<{
    financeAccess: boolean;
    upcoming: { id: string; resource: string; title: string; start_utc: string; end_utc: string; status: string }[];
    counts: { activeHolds: number; clients: number; newInquiries: number; queuedNotifications: number; openProposals: number };
    finance: { openAgreements: number; paymentCounts: Record<string, number>; cashCollected: number; earnedRevenue: number; refunds: number; compensationDue: number } | null;
    sandbox: boolean;
    live?: boolean;
    afterpayLive: boolean;
  } | null>(null);
  const [scheduleFinance, setScheduleFinance] = useState(false);
  const [checkoutInfo, setCheckoutInfo] = useState<Record<string,unknown> | null>(null);
  const [bookings, setBookings] = useState<Record<string, unknown>[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [clients, setClients] = useState<Record<string, unknown>[]>([]);
  const [agreements, setAgreements] = useState<Record<string, unknown>[]>([]);
  const [payments, setPayments] = useState<Record<string, unknown>[]>([]);
  const [financeData, setFinanceData] = useState<{
    overall: Record<string, number>;
    byDivision: Record<string, Record<string, number>>;
    entries: Record<string, unknown>[];
    disclaimer: string;
  } | null>(null);
  const [financeDenied, setFinanceDenied] = useState(false);
  const [notifications, setNotifications] = useState<Record<string, unknown>[]>([]);
  const [proposals, setProposals] = useState<Record<string, unknown>[]>([]);

  const loadSection = useCallback(async (target: Section) => {
    setBusy(true);
    setNote("");
    setFinanceDenied(false);
    try {
      if (target === "Home") {
        setOverview(await e11Call("overview"));
      } else if (target === "Schedule") {
        const res = await e11Call("bookingsList");
        setBookings(res.bookings ?? []);
        setScheduleFinance(res.financeAccess === true);
      } else if (target === "Catalog") {
        const res = await e11Call("catalogList");
        setCatalog(res.items ?? []);
      } else if (target === "Clients") {
        const res = await e11Call("clientsList");
        setClients(res.clients ?? []);
      } else if (target === "Agreements") {
        const [ag, pm] = await Promise.all([
          e11Call("agreementsList"),
          e11Call("paymentsList"),
        ]);
        setAgreements(ag.agreements ?? []);
        setPayments(pm.payments ?? []);
      } else if (target === "Finance") {
        setFinanceData(await e11Call("financeSummary"));
      } else if (target === "Comms") {
        const res = await e11Call("notificationsList");
        setNotifications(res.notifications ?? []);
        setProposals(res.proposals ?? []);
      }
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 403 && (target === "Agreements" || target === "Finance")) {
        setFinanceDenied(true);
      }
      setNote(err.message || "Could not load operations data.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadSection(section);
  }, [section, loadSection]);

  async function submitOp(
    operation: string,
    payload: Record<string, unknown>,
    form?: HTMLFormElement,
    success = "Saved.",
  ) {
    if (!online) {
      setNote("You are offline. Reconnect before saving bookings, payments, or records.");
      return;
    }
    setBusy(true);
    setNote("");
    try {
      await e11Call(operation, payload);
      form?.reset();
      await loadSection(section);
      setNote(success);
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function inspectCheckout(b: Record<string,unknown>, operation: string) {
    if (!online || busy) return;
    setBusy(true); setNote(""); setCheckoutInfo(null);
    try {
      const result = await e11Call(operation,{id:b.id});
      await loadSection("Schedule");
      setCheckoutInfo(result.checkout);
    } catch (e) { setNote(e instanceof Error ? e.message : "Square status unavailable."); }
    finally { setBusy(false); }
  }
  function paymentControls(b: Record<string,unknown>) {
    if (!b.payment_state && !(b.status === "hold" && b.hold_expires === null)) return null;
    return <div className="rule">
      <p>Square checkout: <strong>{String(b.payment_state || "pending")}</strong>
        {Number(b.payment_refund_review) > 0 && " — refund requires review"}</p>
      {b.booking_notes ? <p>{String(b.booking_notes)}</p> : null}
      {scheduleFinance ? <div className="tabs">
        <button type="button" disabled={busy || !online} onClick={() => void inspectCheckout(b,"bookingCheckoutStatus")}>Verify payment</button>
        {b.payment_state === "creating" && <button type="button" disabled={busy || !online} onClick={() => void inspectCheckout(b,"bookingCheckoutRecover")}>Recover checkout</button>}
        {["open","closing"].includes(String(b.payment_state)) && <button type="button" disabled={busy || !online} onClick={() => {
          if (window.confirm("Close this unpaid Square checkout? The time will be freed only after Square confirms cancellation.")) void inspectCheckout(b,"bookingCheckoutClose");
        }}>Close unpaid checkout</button>}
      </div> : <p>Finance access is required to reconcile or close this checkout.</p>}
    </div>;
  }

  function onBookingCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const date = String(f.get("date"));
      const startTime = String(f.get("startTime"));
      const durationMin = Number(f.get("durationMin") || 120);
      const startUtc = nyLocalToUtcIso(date, startTime);
      const endUtc = new Date(Date.parse(startUtc) + durationMin * 60_000).toISOString();
      void submitOp(
        "bookingCreate",
        {
          title: String(f.get("title")),
          resource: String(f.get("resource") || "studio-a"),
          kind: String(f.get("kind") || "manual"),
          status: String(f.get("kind") === "blocked" ? "blocked" : f.get("status") || "hold"),
          startUtc,
          endUtc,
          bufferMin: Number(f.get("bufferMin") || 15),
          clientId: String(f.get("clientId") || "") || undefined,
          policyNote: String(f.get("policyNote") || ""),
        },
        e.currentTarget,
        "Booking saved.",
      );
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Invalid date or time.");
    }
  }

  const bookingsByDay = useMemo(() => {
    const map = new Map<string, Record<string, unknown>[]>();
    for (const b of bookings) {
      const day = formatNy(String(b.start_utc)).split(",").slice(0, 2).join(",");
      const list = map.get(day) ?? [];
      list.push(b);
      map.set(day, list);
    }
    return Array.from(map.entries());
  }, [bookings]);

  return (
    <section className="e11-ops">
      <div className="private-desk-intro">
        <h2>Commercial command center (E11)</h2>
        <p>
          Phone-first operations for catalog, Eastern Time scheduling, clients,
          agreements, billing, finance separation, and approval-gated
          communications.
        </p>
        <Link className="text-link" to="/packages">
          Open public package builder
        </Link>
      </div>

      <nav className="tabs e11-ops-tabs" aria-label="E11 operations">
        {sections.map((name) => (
          <button
            key={name}
            type="button"
            disabled={busy}
            aria-pressed={section === name}
            onClick={() => setSection(name)}
          >
            {name}
          </button>
        ))}
      </nav>

      <p role="status">{busy ? "Working…" : note}</p>

      {section === "Home" && overview && (
        <>
          <div className="owner-grid">
            <button type="button" onClick={() => setSection("Schedule")}>
              <strong>{overview.upcoming.length}</strong>
              Upcoming (7 days)
            </button>
            <button type="button" onClick={() => setSection("Schedule")}>
              <strong>{overview.counts.activeHolds}</strong>
              Active slot holds
            </button>
            <button type="button" onClick={() => setSection("Clients")}>
              <strong>{overview.counts.clients}</strong>
              Active clients
            </button>
            <button type="button" onClick={() => setSection("Comms")}>
              <strong>{overview.counts.queuedNotifications}</strong>
              Queued drafts
            </button>
            <button type="button" onClick={() => setSection("Comms")}>
              <strong>{overview.counts.openProposals}</strong>
              AI proposals awaiting approval
            </button>
          </div>
          <div className="rule">
            <h3>Payment &amp; authority posture</h3>
            <p className="fine">
              Square {overview.live ? "live invoices" : overview.sandbox ? "sandbox" : "offline"} ·
              Afterpay live: {overview.afterpayLive ? "enabled" : "disabled"} ·
              Independent finance grant:{" "}
              {overview.financeAccess ? "active" : "not granted"}
            </p>
            {overview.finance && (
              <p>
                Cash collected {money(overview.finance.cashCollected)} · Earned{" "}
                {money(overview.finance.earnedRevenue)} · Refunds{" "}
                {money(overview.finance.refunds)} · Comp due{" "}
                {money(overview.finance.compensationDue)} · Open agreements{" "}
                {overview.finance.openAgreements}
              </p>
            )}
          </div>
          <h3>This week (America/New_York)</h3>
          {overview.upcoming.length ? (
            overview.upcoming.map((b) => (
              <article className="rule" key={b.id}>
                <strong>{b.title}</strong>
                <p>
                  {formatNy(b.start_utc)} · {b.resource} · {b.status}
                </p>
              </article>
            ))
          ) : (
            <div className="private-empty">
              <p>No upcoming bookings in the next 7 days.</p>
            </div>
          )}
        </>
      )}

      {section === "Schedule" && (
        <>
          <form className="rule e11-form" onSubmit={onBookingCreate}>
            <h3>Create booking, hold, or blocked time</h3>
            <label>
              Title
              <input name="title" required maxLength={160} placeholder="Vocal session" />
            </label>
            <div className="duo">
              <label>
                Resource
                <input name="resource" defaultValue="studio-a" required />
              </label>
              <label>
                Kind
                <select name="kind" defaultValue="manual">
                  <option value="manual">Manual booking</option>
                  <option value="instant">Instant booking</option>
                  <option value="quote">Quote hold</option>
                  <option value="recurring">Recurring</option>
                  <option value="blocked">Blocked time</option>
                </select>
              </label>
            </div>
            <div className="duo">
              <label>
                Date (ET)
                <input type="date" name="date" required />
              </label>
              <label>
                Start time (ET)
                <input type="time" name="startTime" defaultValue="14:00" required />
              </label>
            </div>
            <div className="duo">
              <label>
                Duration (min)
                <input type="number" name="durationMin" defaultValue={120} min={30} max={480} />
              </label>
              <label>
                Buffer (min)
                <input type="number" name="bufferMin" defaultValue={15} min={0} max={120} />
              </label>
            </div>
            <label>
              Status
              <select name="status" defaultValue="hold">
                <option value="hold">Hold (15 min expiry)</option>
                <option value="confirmed">Confirmed</option>
              </select>
            </label>
            <label>
              Policy / notes
              <input name="policyNote" maxLength={800} />
            </label>
            <button className="button" disabled={busy}>
              Save slot
            </button>
          </form>

          <div className="adm-card-head">
            <h3>Bookings &amp; blocks ({bookings.length})</h3>
            <div className="adm-toolbar">
              <button
                type="button"
                className="adm-btn"
                aria-pressed={scheduleView === "calendar"}
                onClick={() => setScheduleView("calendar")}
              >
                Day view
              </button>
              <button
                type="button"
                className="adm-btn"
                aria-pressed={scheduleView === "list"}
                onClick={() => setScheduleView("list")}
              >
                List
              </button>
              <button
                type="button"
                className="adm-btn"
                disabled={bookings.length === 0}
                onClick={() =>
                  exportCsv(
                    "intervised-bookings.csv",
                    ["ID", "Title", "Resource", "Start (UTC)", "End (UTC)", "Status", "Buffer Min"],
                    bookings.map((b) => [
                      b.id,
                      b.title,
                      b.resource,
                      b.start_utc,
                      b.end_utc,
                      b.status,
                      b.buffer_min,
                    ]),
                  )
                }
              >
                Export CSV
              </button>
            </div>
          </div>
          {checkoutInfo && <section className="rule" role="status">
            <strong>Square verification: {String(checkoutInfo.state)}</strong>
            <p>Booking {String(checkoutInfo.id)} · Initial payment {money(Number(checkoutInfo.dueCents))} · Refunded {money(Number(checkoutInfo.refundedCents))}</p>
            {checkoutInfo.orderId ? <p>Square order: {String(checkoutInfo.orderId)}</p> : null}
            {checkoutInfo.notes ? <p>Session notes: {String(checkoutInfo.notes)}</p> : null}
          </section>}
          {bookings.length ? (
            scheduleView === "calendar" ? (
              <div className="adm-main">
                {bookingsByDay.map(([day, list]) => (
                  <section className="adm-card" key={day}>
                    <h4 style={{ margin: 0, color: "#c7a574" }}>{day} (America/New_York)</h4>
                    {list.map((b) => (
                      <article className="rule" key={String(b.id)}>
                        <strong>
                          {String(b.title)} · {String(b.status)}
                        </strong>
                        <p>
                          {formatNy(String(b.start_utc))} – {formatNy(String(b.end_utc))} ·{" "}
                          {String(b.resource)} · Buffer {String(b.buffer_min)}m
                        </p>
                        {paymentControls(b)}
                        <div className="tabs">
                          {["confirmed", "completed", "cancelled", "no_show"].map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={busy || !online || b.status === st || (b.status === "hold" && b.hold_expires === null)}
                              onClick={() =>
                                void submitOp("bookingTransition", {
                                  id: b.id,
                                  version: Number(b.version),
                                  status: st,
                                })
                              }
                            >
                              {st.replace("_", " ")}
                            </button>
                          ))}
                        </div>
                      </article>
                    ))}
                  </section>
                ))}
              </div>
            ) : (
            bookings.map((b) => (
              <article className="rule" key={String(b.id)}>
                <strong>
                  {String(b.title)} · {String(b.status)}
                </strong>
                <p>
                  {formatNy(String(b.start_utc))} – {formatNy(String(b.end_utc))} ·{" "}
                  {String(b.resource)} · Buffer {String(b.buffer_min)}m
                </p>
                {paymentControls(b)}
                <div className="tabs">
                  {["confirmed", "completed", "cancelled", "no_show"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busy || !online || b.status === st || (b.status === "hold" && b.hold_expires === null)}
                      onClick={() =>
                        void submitOp("bookingTransition", {
                          id: b.id,
                          version: Number(b.version),
                          status: st,
                        })
                      }
                    >
                      {st.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </article>
            )))
          ) : (
            <div className="private-empty">
              <p>No bookings recorded yet.</p>
            </div>
          )}
        </>
      )}

      {section === "Catalog" && (
        <>
          <form
            className="rule e11-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submitOp(
                "catalogSave",
                {
                  slug: String(f.get("slug")),
                  name: String(f.get("name")),
                  summary: String(f.get("summary")),
                  division: String(f.get("division")),
                  kind: String(f.get("kind")),
                  state: String(f.get("state")),
                  priceCents: Math.round(Number(f.get("priceUsd") || 0) * 100),
                  billingUnit: String(f.get("billingUnit") || "session"),
                  quoteOnly: f.get("quoteOnly") === "on",
                  durationMin: Number(f.get("durationMin") || 0),
                  bufferMin: Number(f.get("bufferMin") || 15),
                  depositOptions: [50, 100],
                  deliveryScope: String(f.get("deliveryScope") || ""),
                  termsNote: String(f.get("termsNote") || ""),
                },
                e.currentTarget,
                "Catalog version saved.",
              );
            }}
          >
            <h3>Create or revise service price</h3>
            <div className="duo">
              <label>
                Slug
                <input name="slug" required pattern="[a-z0-9-]+" placeholder="recording-2h" />
              </label>
              <label>
                Name
                <input name="name" required maxLength={140} />
              </label>
            </div>
            <div className="duo">
              <label>
                Division
                <select name="division" defaultValue="Audio">
                  <option>Audio</option>
                  <option>Visuals</option>
                  <option>Web</option>
                  <option>Systems</option>
                </select>
              </label>
              <label>
                State
                <select name="state" defaultValue="draft">
                  <option value="draft">Draft</option>
                  <option value="preview">Preview</option>
                  <option value="published">Published</option>
                  <option value="retired">Retired</option>
                </select>
              </label>
            </div>
            <div className="duo">
              <label>
                Kind
                <select name="kind" defaultValue="service">
                  <option value="service">Service</option>
                  <option value="package">Package</option>
                  <option value="addon">Add-on</option>
                  <option value="bundle">Bundle</option>
                  <option value="recurring">Recurring</option>
                </select>
              </label>
              <label>
                Price (USD)
                <input name="priceUsd" type="number" step="0.01" min="0" defaultValue="80" />
              </label>
            </div>
            <label>
              Summary
              <input name="summary" maxLength={600} />
            </label>
            <label>
              <input type="checkbox" name="quoteOnly" />
              Quote-only (no fixed checkout price)
            </label>
            <button className="button" disabled={busy}>
              Save version
            </button>
          </form>

          <h3>Current catalog ({catalog.length})</h3>
          {catalog.map((item) => (
            <article className="rule" key={item.slug}>
              <strong>
                {item.name} · v{item.version} · {item.state}
              </strong>
              <p>
                {item.division} ·{" "}
                {item.quoteOnly ? "Quote only" : money(item.priceCents) + " / " + item.billingUnit}
                {" · "}
                {item.summary}
              </p>
              <p className="fine">{item.termsNote}</p>
            </article>
          ))}
        </>
      )}

      {section === "Clients" && (
        <>
          <form
            className="rule e11-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submitOp(
                "clientSave",
                {
                  kind: String(f.get("kind")),
                  displayName: String(f.get("displayName")),
                  email: String(f.get("email") || "") || undefined,
                  phone: String(f.get("phone") || "") || undefined,
                  preferredChannel: String(f.get("preferredChannel") || "email"),
                  consentUpdates: f.get("consentUpdates") === "on",
                  consentMarketing: f.get("consentMarketing") === "on",
                  principal: String(f.get("principal") || "") || undefined,
                  notes: String(f.get("notes") || ""),
                },
                e.currentTarget,
                "Client saved.",
              );
            }}
          >
            <h3>Add client record</h3>
            <div className="duo">
              <label>
                Type
                <select name="kind" defaultValue="person">
                  <option value="person">Person</option>
                  <option value="organization">Organization</option>
                </select>
              </label>
              <label>
                Display name
                <input name="displayName" required maxLength={160} />
              </label>
            </div>
            <div className="duo">
              <label>
                Email
                <input name="email" type="email" maxLength={254} />
              </label>
              <label>
                Phone (optional)
                <input name="phone" maxLength={40} />
              </label>
            </div>
            <label>
              Linked verified member principal (optional)
              <input name="principal" maxLength={200} />
            </label>
            <label>
              <input type="checkbox" name="consentUpdates" defaultChecked />
              Consent to project/booking updates
            </label>
            <label>
              <input type="checkbox" name="consentMarketing" />
              Consent to optional marketing messages
            </label>
            <button className="button" disabled={busy}>
              Save client
            </button>
          </form>

          <div className="adm-card-head">
            <h3>Active clients ({clients.length})</h3>
            <button
              type="button"
              className="adm-btn"
              disabled={clients.length === 0}
              onClick={() =>
                exportCsv(
                  "intervised-clients.csv",
                  ["ID", "Name", "Kind", "Email", "Consent Updates", "Consent Marketing"],
                  clients.map((c) => [
                    c.id,
                    c.display_name,
                    c.kind,
                    c.email || "",
                    c.consent_updates,
                    c.consent_marketing,
                  ]),
                )
              }
            >
              Export CSV
            </button>
          </div>
          {clients.length ? (
            clients.map((c) => (
              <article className="rule" key={String(c.id)}>
                <strong>
                  {String(c.display_name)} · {String(c.kind)}
                </strong>
                <p>
                  {String(c.id)} · {String(c.email || "No email")} · Updates{" "}
                  {c.consent_updates === 1 ? "on" : "off"}
                </p>
                <button
                  type="button"
                  className="text-link"
                  onClick={async () => {
                    try {
                      const exported = await e11Call("clientExport", { id: c.id });
                      const blob = new Blob([JSON.stringify(exported, null, 2)], {
                        type: "application/json",
                      });
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(blob);
                      a.download = `client-${String(c.id)}.json`;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(a.href), 15000);
                    } catch {
                      setNote("Export failed.");
                    }
                  }}
                >
                  Export client record (JSON)
                </button>
              </article>
            ))
          ) : (
            <div className="private-empty">
              <p>No client records yet.</p>
            </div>
          )}
        </>
      )}

      {(section === "Agreements" || section === "Finance") && financeDenied && (
        <div className="private-empty">
          <h3>Independent finance access required</h3>
          <p>
            Owner membership alone does not grant finance, agreement, or ledger
            authority. Provision an explicit row in <code>finance_access</code>{" "}
            only for principals authorized to manage billing and compensation.
          </p>
        </div>
      )}

      {section === "Agreements" && !financeDenied && (
        <>
          <form
            className="rule e11-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const slugRaw = String(f.get("selectedSlugs") || "").trim();
              void submitOp(
                "agreementCreate",
                {
                  division: String(f.get("division")),
                  clientId: String(f.get("clientId") || "") || undefined,
                  bundleSlug: f.get("useBundle") === "on" ? "complete-song-package" : undefined,
                  selectedSlugs: slugRaw ? slugRaw.split(",").map((s) => s.trim()) : [],
                  customTotalCents: Math.round(Number(f.get("customUsd") || 0) * 100),
                  schedule: String(f.get("schedule")),
                  paymentMethod: String(f.get("paymentMethod")),
                  notes: String(f.get("notes") || ""),
                },
                e.currentTarget,
                "Agreement draft created.",
              );
            }}
          >
            <h3>Create agreement / quote revision</h3>
            <div className="duo">
              <label>
                Division
                <select name="division" defaultValue="Audio">
                  <option>Audio</option>
                  <option>Visuals</option>
                  <option>Web</option>
                  <option>Systems</option>
                </select>
              </label>
              <label>
                Schedule
                <select name="schedule" defaultValue="deposit_50">
                  <option value="deposit_50">50% deposit</option>
                  <option value="full_100">100% payment</option>
                </select>
              </label>
            </div>
            <div className="duo">
              <label>
                Payment method
                <select name="paymentMethod" defaultValue="card">
                  <option value="card">Card (Square)</option>
                  <option value="afterpay">Afterpay (100% only)</option>
                  <option value="cash">Cash</option>
                  <option value="external">External transfer</option>
                </select>
              </label>
              <label>
                Custom total USD (if no catalog slugs)
                <input name="customUsd" type="number" step="0.01" min="0" defaultValue="0" />
              </label>
            </div>
            <label>
              Service slugs (comma-separated, e.g. recording-2h,mix-master-addon)
              <input name="selectedSlugs" />
            </label>
            <label>
              <input type="checkbox" name="useBundle" />
              Apply $100 complete song promotional bundle override
            </label>
            <label>
              Scope notes
              <textarea name="notes" maxLength={1500} />
            </label>
            <button className="button" disabled={busy}>
              Create draft agreement
            </button>
          </form>

          <h3>Agreements ({agreements.length})</h3>
          {agreements.map((a) => (
            <article className="rule" key={String(a.id) + ":" + String(a.version)}>
              <strong>
                {String(a.id)} · rev {String(a.revision)} · {String(a.state)}
              </strong>
              <p>
                {String(a.division)} · Total {money(Number(a.total_cents))} · Deposit{" "}
                {String(a.deposit_pct)}% ({money(Number(a.deposit_cents))}) ·{" "}
                {String(a.payment_method)}
              </p>
              {a.state !== "accepted" && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() =>
                    void submitOp("agreementAccept", {
                      id: a.id,
                      version: Number(a.version),
                      evidence: "Explicit owner-recorded confirmation",
                    })
                  }
                >
                  Record explicit acceptance
                </button>
              )}
            </article>
          ))}

          <h3>Manual / external payments ({payments.length})</h3>
          {payments.map((p) => (
            <article className="rule" key={String(p.id)}>
              <strong>
                {money(Number(p.amount_cents))} · {String(p.method)} · {String(p.status)}
              </strong>
              <p>
                {String(p.reference)} · {String(p.evidence)}
              </p>
            </article>
          ))}
        </>
      )}

      {section === "Finance" && !financeDenied && financeData && (
        <>
          <div className="adm-card-head">
            <p className="fine" style={{ margin: 0 }}>{financeData.disclaimer}</p>
            <button
              type="button"
              className="adm-btn"
              disabled={financeData.entries.length === 0}
              onClick={() =>
                exportCsv(
                  "intervised-ledger.csv",
                  ["ID", "Division", "Category", "Amount USD", "Reference", "Evidence"],
                  financeData.entries.map((en) => [
                    en.id,
                    en.division,
                    en.category,
                    (Number(en.amount_cents || 0) / 100).toFixed(2),
                    en.reference || "",
                    en.evidence || "",
                  ]),
                )
              }
            >
              Export ledger CSV
            </button>
          </div>
          <BarBreakdownChart
            title="Separated financial categories (USD)"
            subtitle="Cash collected, earned revenue, refunds, costs, and compensation stay separate."
            data={[
              { label: "Cash collected", value: financeData.overall.cashCollected ?? 0, displayValue: money(financeData.overall.cashCollected ?? 0) },
              { label: "Earned revenue", value: financeData.overall.earnedRevenue ?? 0, displayValue: money(financeData.overall.earnedRevenue ?? 0) },
              { label: "Refunds", value: financeData.overall.refunds ?? 0, displayValue: money(financeData.overall.refunds ?? 0) },
              { label: "Direct costs", value: financeData.overall.directCosts ?? 0, displayValue: money(financeData.overall.directCosts ?? 0) },
              { label: "Compensation due", value: financeData.overall.compensationDue ?? 0, displayValue: money(financeData.overall.compensationDue ?? 0) },
              { label: "Proposed allocations", value: financeData.overall.proposedAllocations ?? 0, displayValue: money(financeData.overall.proposedAllocations ?? 0) },
            ]}
          />
          <div className="owner-grid">
            <div>
              <strong>{money(financeData.overall.cashCollected ?? 0)}</strong>
              Cash collected
            </div>
            <div>
              <strong>{money(financeData.overall.earnedRevenue ?? 0)}</strong>
              Earned revenue
            </div>
            <div>
              <strong>{money(financeData.overall.refunds ?? 0)}</strong>
              Refunds
            </div>
            <div>
              <strong>{money(financeData.overall.directCosts ?? 0)}</strong>
              Direct costs
            </div>
            <div>
              <strong>{money(financeData.overall.compensationDue ?? 0)}</strong>
              Compensation due
            </div>
            <div>
              <strong>{money(financeData.overall.proposedAllocations ?? 0)}</strong>
              Proposed allocations
            </div>
          </div>

          <form
            className="rule e11-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submitOp(
                "ledgerAdd",
                {
                  division: String(f.get("division")),
                  category: String(f.get("category")),
                  amountCents: Math.round(Number(f.get("amountUsd") || 0) * 100),
                  reference: String(f.get("reference")),
                  evidence: String(f.get("evidence")),
                  contributor: String(f.get("contributor") || "") || undefined,
                },
                e.currentTarget,
                "Ledger entry recorded.",
              );
            }}
          >
            <h3>Record ledger entry</h3>
            <div className="duo">
              <label>
                Division
                <select name="division" defaultValue="Audio">
                  <option>Audio</option>
                  <option>Visuals</option>
                  <option>Web</option>
                  <option>Systems</option>
                </select>
              </label>
              <label>
                Category
                <select name="category" defaultValue="cash_collected">
                  <option value="cash_collected">Cash collected</option>
                  <option value="earned_revenue">Earned revenue</option>
                  <option value="tax">Tax</option>
                  <option value="refund">Refund</option>
                  <option value="direct_cost">Direct cost</option>
                  <option value="obligation">Obligation</option>
                  <option value="compensation_due">Compensation due</option>
                  <option value="compensation_paid">Compensation paid</option>
                  <option value="proposed_allocation">Proposed allocation</option>
                </select>
              </label>
            </div>
            <div className="duo">
              <label>
                Amount (USD)
                <input name="amountUsd" type="number" step="0.01" min="0.01" required />
              </label>
              <label>
                Unique reference
                <input name="reference" required maxLength={120} />
              </label>
            </div>
            <label>
              Evidence
              <input name="evidence" required maxLength={1200} />
            </label>
            <button className="button" disabled={busy}>
              Add entry
            </button>
          </form>
        </>
      )}

      {section === "Comms" && (
        <>
          <form
            className="rule e11-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submitOp(
                "notificationQueue",
                {
                  kind: String(f.get("kind")),
                  channel: String(f.get("channel")),
                  dedupKey: String(f.get("dedupKey")),
                  subject: String(f.get("subject")),
                  body: String(f.get("body")),
                },
                e.currentTarget,
                "Notification draft queued (no message sent automatically).",
              );
            }}
          >
            <h3>Queue notification draft (no paid SMS, no auto-send)</h3>
            <div className="duo">
              <label>
                Template
                <select name="kind" defaultValue="booking_confirmation">
                  <option value="booking_confirmation">Booking confirmation</option>
                  <option value="reminder">Reminder</option>
                  <option value="quote_expiry">Quote expiry</option>
                  <option value="payment_due">Payment due</option>
                  <option value="delivery_review">Delivery review</option>
                  <option value="reschedule">Reschedule</option>
                  <option value="owner_action">Owner action</option>
                </select>
              </label>
              <label>
                Channel
                <select name="channel" defaultValue="email_draft">
                  <option value="email_draft">Email draft</option>
                  <option value="calendar_draft">Calendar draft</option>
                  <option value="owner_queue">Owner action queue</option>
                </select>
              </label>
            </div>
            <label>
              Dedup key
              <input name="dedupKey" required maxLength={160} placeholder="booking-123-confirm" />
            </label>
            <label>
              Subject
              <input name="subject" required maxLength={200} />
            </label>
            <label>
              Body
              <textarea name="body" required maxLength={3000} />
            </label>
            <button className="button" disabled={busy}>
              Queue draft
            </button>
          </form>

          <h3>Queued drafts ({notifications.length})</h3>
          {notifications.map((n) => (
            <article className="rule" key={String(n.id)}>
              <strong>
                {String(n.subject)} · {String(n.status)}
              </strong>
              <p className="fine">
                {String(n.kind)} · {String(n.channel)} · key {String(n.dedup_key)}
              </p>
            </article>
          ))}

          <h3>AI action proposals ({proposals.length})</h3>
          {proposals.map((p) => (
            <article className="rule" key={String(p.id)}>
              <strong>
                {String(p.summary)} · {String(p.status)}
              </strong>
              <p className="fine">
                Requires {String(p.authority_required)} approval · {String(p.kind)}
              </p>
              {p.status === "proposed" && (
                <div className="tabs">
                  <button
                    type="button"
                    onClick={() =>
                      void submitOp("proposalDecide", { id: p.id, status: "approved" })
                    }
                  >
                    Approve proposal
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void submitOp("proposalDecide", { id: p.id, status: "dismissed" })
                    }
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
