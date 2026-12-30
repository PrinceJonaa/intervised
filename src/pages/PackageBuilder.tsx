import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  INITIAL_E11_CATALOG,
  calculateQuote,
  type CatalogItem,
  type PaymentSchedule,
  type SlotWindow,
} from "../e11";
import { Back, Kicker } from "../ui";

const money = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );

function todayYmdNy() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default function PackageBuilder() {
  const [catalog, setCatalog] = useState<CatalogItem[]>(INITIAL_E11_CATALOG);
  const [useBundle, setUseBundle] = useState(false);
  const [selected, setSelected] = useState<string[]>(["recording-2h"]);
  const [schedule, setSchedule] = useState<PaymentSchedule>("deposit_50");
  const [includeDraftAddons, setIncludeDraftAddons] = useState(false);
  const [date, setDate] = useState(() => todayYmdNy());
  const [chosenSlot, setChosenSlot] = useState<SlotWindow | null>(null);
  const [slots, setSlots] = useState<SlotWindow[]>([]);
  const [slotsState, setSlotsState] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    let active = true;
    fetch("/api/catalog", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.items) || !data.items.length) return;
        const merged = new Map<string, CatalogItem>();
        for (const item of INITIAL_E11_CATALOG) merged.set(item.slug, item);
        for (const item of data.items as CatalogItem[]) merged.set(item.slug, item);
        setCatalog(Array.from(merged.values()));
      })
      .catch(() => {
        // Keep baseline catalog displayed if offline.
      });
    return () => {
      active = false;
    };
  }, []);

  const quote = useMemo(
    () =>
      calculateQuote({
        catalog,
        selectedSlugs: selected,
        bundleSlug: useBundle ? "complete-song-package" : null,
        schedule,
        merchantAfterpayEligible: false,
      }),
    [catalog, selected, useBundle, schedule],
  );

  const visibleItems = catalog.filter(
    (item) =>
      item.slug !== "complete-song-package" &&
      (item.state === "published" || (includeDraftAddons && item.state === "draft")),
  );

  const durationMin = useMemo(() => {
    if (useBundle) return 120;
    const rec = selected.find((s) => s.startsWith("recording-"));
    if (rec === "recording-1h") return 60;
    if (rec === "recording-4h") return 240;
    return 120;
  }, [selected, useBundle]);

  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setSlots([]);
    setChosenSlot(null);
    setSlotsState("loading");
    void fetch(`/api/availability?resource=studio-a&date=${encodeURIComponent(date)}&duration=${durationMin}`, { cache: "no-store", signal: controller.signal })
      .then(res => { if (!res.ok) throw Error(); return res.json(); })
      .then(data => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.slots)) throw Error();
        setSlots(data.slots);
        setSlotsState("idle");
      })
      .catch(() => { if (!controller.signal.aborted) setSlotsState("error"); });
    return () => controller.abort();
  }, [date, durationMin, refresh]);

  function checkAvailability() {
    setChosenSlot(null);
    setSlots([]);
    setSlotsState("loading");
    setRefresh(value => value + 1);
  }

  type Hold = { id: string; hold_expires: number; start_utc?: string };
  const [hold, setHold] = useState<Hold | null>(null);
  const [holdEnabled, setHoldEnabled] = useState(false);
  const [holdBusy, setHoldBusy] = useState(false);
  const [holdError, setHoldError] = useState("");
  const [clockOffset, setClockOffset] = useState(0);
  const [clock, setClock] = useState(Date.now());
  async function sessionAction(input: Record<string, unknown>) {
    const res = await fetch("/api/session", {method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),cache:"no-store"});
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Reservation unavailable.");
    return data;
  }
  useEffect(() => {
    let active = true;
    void sessionAction({action:"e11ClientHoldStatus"}).then(data => {
      if (!active) return;
      setHoldEnabled(data.enabled === true);
      if (typeof data.serverTime === "number") setClockOffset(data.serverTime * 1000 - Date.now());
      setHold(data.booking || null);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!hold) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hold]);
  const remaining = hold ? Math.max(0, Math.ceil((hold.hold_expires * 1000 - clock - clockOffset) / 1000)) : 0;
  useEffect(() => {
    if (hold && remaining === 0) { setHold(null); setRefresh(v => v + 1); }
  }, [hold, remaining]);
  const instantSlug = !useBundle && selected.length === 1 && selected[0].startsWith("recording-") && !quote.quoteOnly && !quote.hasDraftItems ? selected[0] : null;
  async function reserve() {
    if (!chosenSlot || !instantSlug || holdBusy || hold) return;
    setHoldBusy(true); setHoldError("");
    try {
      const data = await sessionAction({action:"e11ClientHold",serviceSlug:instantSlug,startUtc:chosenSlot.startUtc});
      setClock(Date.now());
      setHold({...data.booking,start_utc:data.startUtc});
      setRefresh(v => v + 1);
    } catch (e) { setHoldError(e instanceof Error ? e.message : "Reservation unavailable."); }
    finally { setHoldBusy(false); }
  }
  async function release() {
    if (!hold || holdBusy) return;
    setHoldBusy(true); setHoldError("");
    try {
      await sessionAction({action:"e11ClientReleaseHold",id:hold.id});
      setHold(null); setRefresh(v => v + 1);
    } catch (e) { setHoldError(e instanceof Error ? e.message : "Unable to release reservation."); }
    finally { setHoldBusy(false); }
  }

  function toggle(slug: string) {
    setChosenSlot(null);
    setSelected((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  }

  const studioSlug = useBundle && quote.bundleApplied && quote.lines.every(line => line.overriddenBy || line.slug === quote.bundleApplied)
    ? quote.bundleApplied : instantSlug;
  const params = new URLSearchParams({session: studioSlug || "", schedule});
  if (chosenSlot) params.set("start", chosenSlot.startUtc);
  const requestTopic = encodeURIComponent(
    [
      "Package estimate",
      quote.bundleApplied ? "Complete song package ($100)" : selected.join(", "),
      ...(chosenSlot ? ["Preferred session: " + chosenSlot.labelNy + " ET (" + chosenSlot.startUtc + ")"] : []),
      "Schedule: " + (schedule === "full_100" ? "100% payment" : "50% deposit"),
      quote.quoteOnly ? "Quote-only scope included" : "Est. " + money(quote.totalCents),
    ].join(" · "),
  );

  return (
    <div className="wrap page e11-builder">
      <Back to="/services">All services</Back>
      <Kicker>Service catalog &amp; pricing</Kicker>
      <h1>Build a package</h1>
      <p className="lead">
        Estimate scope in USD before requesting a date. Standard checkout uses a
        50% deposit or 100% full payment. No charge happens on this page.
      </p>

      <div className="e11-builder-grid">
        <div className="e11-builder-options">
          <section className="rule">
            <h2>Promotional bundle</h2>
            <label className="e11-choice-card">
              <input
                type="checkbox"
                checked={useBundle}
                onChange={(e) => { setChosenSlot(null); setUseBundle(e.target.checked); }}
              />
              <span>
                <strong>Complete song package (with beat) — {money(10000)}</strong>
                <small>
                  Includes a 2-hour recording session, beat, and mix/master.
                  Overrides individual recording, mix/master, and beat license
                  line items.
                </small>
              </span>
            </label>
          </section>

          <section className="rule">
            <div className="row">
              <h2>Services &amp; add-ons</h2>
              <label className="e11-inline-toggle">
                <input
                  type="checkbox"
                  checked={includeDraftAddons}
                  onChange={(e) => setIncludeDraftAddons(e.target.checked)}
                />
                Show configurable add-ons (draft)
              </label>
            </div>
            <div className="e11-service-list">
              {visibleItems.map((item) => {
                const checked = selected.includes(item.slug);
                const overridden =
                  useBundle &&
                  item.slug !== "stems-addon" &&
                  ["recording-1h", "recording-2h", "mix-master-addon", "beat-license-addon"].includes(item.slug);
                return (
                  <label
                    key={item.slug}
                    className="e11-choice-card"
                    data-draft={item.state === "draft" ? "true" : undefined}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(item.slug)}
                    />
                    <span>
                      <strong>
                        {item.name} —{" "}
                        {item.quoteOnly
                          ? "Quote only"
                          : item.billingUnit === "from"
                            ? "From " + money(item.priceCents)
                            : item.billingUnit === "month"
                              ? "From " + money(item.priceCents) + "/mo"
                              : money(item.priceCents)}
                      </strong>
                      <small>
                        {item.division}
                        {item.state === "draft" ? " · Draft configurable add-on" : ""}
                        {overridden ? " · Included in $100 bundle" : ""}
                        {" — "}
                        {item.summary}
                      </small>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="rule">
            <h2>Check studio availability (ET)</h2>
            <p className="fine">
              Times shown in America/New_York and persisted in UTC. Checking
              availability does not reserve a slot or reveal private client details.
            </p>
            <div className="e11-slot-controls">
              <label>
                Date
                <input
                  type="date"
                  min={todayYmdNy()}
                  value={date}
                  onChange={(e) => { setChosenSlot(null); setSlots([]); setDate(e.target.value); }}
                />
              </label>
              <button
                type="button"
                className="button secondary"
                onClick={() => void checkAvailability()}
                disabled={slotsState === "loading"}
              >
                {slotsState === "loading" ? "Checking…" : "Check open slots"}
              </button>
            </div>
            {slotsState === "error" && (
              <p role="status" className="fine">
                Availability lookup unavailable right now. Include your preferred
                date in your inquiry.
              </p>
            )}
            {!!slots.length && (
              <ul className="e11-slot-grid" aria-label="Studio slots in Eastern Time">
                {slots.map((slot) => (
                  <li key={slot.startUtc} data-open={slot.available ? "true" : "false"}>
                    <button type="button" className="button secondary" disabled={!slot.available || slotsState === "loading"} aria-pressed={chosenSlot?.startUtc === slot.startUtc} onClick={() => setChosenSlot(slot)}>{slot.labelNy}</button>
                    <small>{!slot.available ? "Unavailable" : chosenSlot?.startUtc === slot.startUtc ? "Selected — not reserved" : "Open"}</small>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="panel e11-summary" aria-live="polite">
          <h2>Estimate summary</h2>
          {quote.lines.length ? (
            <ul className="e11-line-items">
              {quote.lines.map((line) => (
                <li key={line.slug}>
                  <span>
                    {line.name}
                    {line.overriddenBy ? " (covered by bundle)" : ""}
                    {line.draft ? " (draft)" : ""}
                  </span>
                  <strong>{line.overriddenBy ? "$0.00" : money(line.lineCents)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="fine">Select a package, service, or add-on to estimate.</p>
          )}

          <fieldset className="e11-schedule">
            <legend>Standard checkout schedule</legend>
            <label>
              <input
                type="radio"
                name="schedule"
                checked={schedule === "deposit_50"}
                onChange={() => setSchedule("deposit_50")}
              />
              50% deposit to book ({money(quote.depositPct === 50 ? quote.depositCents : Math.ceil(quote.totalCents / 2))})
            </label>
            <label>
              <input
                type="radio"
                name="schedule"
                checked={schedule === "full_100"}
                onChange={() => setSchedule("full_100")}
              />
              100% full payment ({money(quote.totalCents)})
            </label>
          </fieldset>

          <dl className="e11-totals">
            <div>
              <dt>Estimated total</dt>
              <dd>{quote.quoteOnly && quote.totalCents === 0 ? "Quote only" : money(quote.totalCents)}</dd>
            </div>
            <div>
              <dt>Due at booking ({quote.depositPct}%)</dt>
              <dd>{money(quote.depositCents)}</dd>
            </div>
            <div>
              <dt>Remaining balance</dt>
              <dd>{money(quote.balanceDueCents)}</dd>
            </div>
          </dl>

          {schedule === "full_100" && quote.totalCents > 0 && (
            <div className="e11-afterpay">
              <strong>Square-native Afterpay (subject to eligibility)</strong>
              <p className="fine">
                {quote.afterpay.reason} Estimated Pay in 4 installment:{" "}
                {money(quote.afterpay.payIn4InstallmentCents)}.{" "}
                {quote.afterpay.disclosure}
              </p>
            </div>
          )}

          {quote.hasDraftItems && (
            <p className="fine">
              Includes configurable draft add-on(s). License and delivery terms
              will be confirmed in writing before payment.
            </p>
          )}
          {quote.quoteOnly && (
            <p className="fine">
              Includes quote-only work. Final pricing is confirmed after scope review.
            </p>
          )}
          <p className="fine">
            Remaining balance due timing and cancellation/refund policies are
            confirmed per written agreement before work begins.
          </p>
          {hold && <section className="rule" aria-label="Active reservation">
            <h3>Temporary reservation</h3>
            <p>{hold.start_utc ? new Date(hold.start_utc).toLocaleString("en-US",{timeZone:"America/New_York",dateStyle:"medium",timeStyle:"short"}) + " ET" : ""}</p>
            <p>Time remaining: {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2,"0")}</p>
            <p className="fine">Not confirmed. Payment checkout is not yet available.</p>
            <button type="button" className="button secondary" disabled={holdBusy} onClick={() => void release()}>Release reservation</button>
          </section>}
          {holdEnabled && !hold && instantSlug && chosenSlot && <button type="button" className="button" disabled={holdBusy} onClick={() => void reserve()}>{holdBusy ? "Reserving…" : "Hold this time for 15 minutes"}</button>}
          {holdError && <p role="alert">{holdError}</p>}
          {studioSlug && !hold ? <Link className="button" to={"/booking?" + params}>
            {chosenSlot ? "Review selected session" : "Choose a recording time"}
          </Link> : <Link className="button" to={"/contact?topic=" + requestTopic}>
            {chosenSlot ? "Request selected session" : "Request this scope"}
          </Link>}
        </aside>
      </div>
    </div>
  );
}
