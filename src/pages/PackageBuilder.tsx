import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  INITIAL_E11_CATALOG,
  calculateQuote,
  type CatalogItem,
  type PaymentSchedule,
  type SlotWindow,
} from "../e11";
import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { Kicker } from "../ui";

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
  const [query] = useSearchParams();
  const restoreStart = useRef(query.get("start"));
  const [useBundle, setUseBundle] = useState(query.get("bundle") === "1");
  const [selected, setSelected] = useState<string[]>(() =>
    query.has("items") ? INITIAL_E11_CATALOG.filter(item =>
      item.slug !== "complete-song-package" && query.get("items")!.split(",").includes(item.slug)
    ).map(item => item.slug) : ["recording-2h"],
  );
  const [schedule, setSchedule] = useState<PaymentSchedule>(query.get("schedule") === "full_100" ? "full_100" : "deposit_50");
  const [includeDraftAddons, setIncludeDraftAddons] = useState(query.get("drafts") === "1");
  const [date, setDate] = useState(() => {
    const day = query.get("date") || "";
    return /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= todayYmdNy() ? day : todayYmdNy();
  });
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
        for (const item of data.items as CatalogItem[]) if(merged.has(item.slug)) merged.set(item.slug, item);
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
    void fetch(`/api/availability?store=1&resource=studio-a&date=${encodeURIComponent(date)}&duration=${durationMin}`, { cache: "no-store", signal: controller.signal })
      .then(res => { if (!res.ok) throw Error(); return res.json(); })
      .then(data => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.slots)) throw Error();
        setSlots(data.slots);
        if (restoreStart.current) {
          setChosenSlot(data.slots.find((slot: SlotWindow) =>
            slot.available && slot.startUtc === restoreStart.current) ?? null);
          restoreStart.current = null;
        }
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
  if(holdEnabled) params.set("request","1");
  if (chosenSlot) params.set("start", chosenSlot.startUtc);
  const edit = new URLSearchParams({
    items: selected.join(","), bundle: useBundle ? "1" : "0",
    drafts: includeDraftAddons ? "1" : "0", schedule, date,
  });
  if (chosenSlot) edit.set("start", chosenSlot.startUtc);
  const inquiry = new URLSearchParams({
    edit: edit.toString(),
    topic: [
      "Package estimate",
      ...quote.lines.filter(line => !line.overriddenBy).map(line =>
        line.name + (line.draft ? " (draft)" : "")),
      ...(chosenSlot ? ["Preferred session: " + chosenSlot.labelNy + " ET (" + chosenSlot.startUtc + ")"] : []),
      "Payment preference: " + (schedule === "full_100" ? "100% payment" : "50% deposit"),
      "Estimated total: " + money(quote.totalCents) + (quote.quoteOnly ? " plus work to be quoted" : ""),
    ].join("\n"),
  });

  const [step, setStep] = useState(1);
  function jump(index: number) {
    const heading = document.getElementById("package-step-" + index);
    setStep(index);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="wrap page ced-booking ced-package" data-stage="1">
      <div className="ced-booking-topline">
        <Link className="text-link" to="/services"><ArrowLeft size={16} aria-hidden="true" /> All services</Link>
        <span>New York City / Eastern Time</span>
      </div>
      <Kicker>Intervised Studio / Packages</Kicker>
      <h1>Build a <em>package</em></h1>
      <p className="ced-booking-intro">Combine services and see your estimate in USD. No payment is taken here.</p>
      <nav className="ced-booking-progress" aria-label="Package sections">
        {["Services", "Time", "Review"].map((label, i) => (
          <button key={label} type="button" aria-current={step === i + 1 ? "step" : undefined}
            onClick={() => jump(i + 1)}>
            <small>0{i + 1}</small><span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="ced-booking-layout">
        <div className="ced-booking-work">
          <section aria-labelledby="package-step-1" onFocus={() => setStep(1)}>
            <p className="ced-booking-eyebrow">01 / Choose your services</p>
            <h2 tabIndex={-1} id="package-step-1">What do you need?</h2>
            <p>Start with the song package or pick individual services below.</p>
            <div className="ced-booking-service-list">
              <label className="ced-booking-service">
                <input
                  type="checkbox"
                  checked={useBundle}
                  onChange={(e) => { setChosenSlot(null); setUseBundle(e.target.checked); }}
                />
                <span>
                  <strong>Complete song package (with beat)</strong>
                  <small>Two hours of recording, a beat, mixing and mastering. Included services are counted once.</small>
                </span>
                <span className="ced-booking-price">{money(catalog.find(item=>item.slug==="complete-song-package")?.priceCents??10000)}</span>
              </label>
            </div>
            <h3>Services &amp; add-ons</h3>
            <label className="package-toggle">
              <input
                type="checkbox"
                checked={includeDraftAddons}
                onChange={(e) => setIncludeDraftAddons(e.target.checked)}
              />
              Show configurable add-ons (draft)
            </label>
            <div className="ced-booking-service-list">
              {visibleItems.map((item) => {
                const checked = selected.includes(item.slug);
                const overridden =
                  useBundle &&
                  item.slug !== "stems-addon" &&
                  ["recording-1h", "recording-2h", "mix-master-addon", "beat-license-addon"].includes(item.slug);
                return (
                  <label
                    key={item.slug}
                    className="ced-booking-service"
                    data-draft={item.state === "draft" ? "true" : undefined}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(item.slug)}
                    />
                    <span>
                      <strong>{item.name}</strong>
                      <small>{item.division} · {item.summary}{item.state === "draft" ? " (Draft)" : ""}</small>
                    </span>
                    <span className="ced-booking-price">
                      {overridden ? "Included" : item.quoteOnly ? "Quote only"
                        : item.billingUnit === "from" ? "From " + money(item.priceCents)
                        : item.billingUnit === "month" ? "From " + money(item.priceCents) + "/mo"
                        : money(item.priceCents)}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="ced-booking-actions">
              <button className="ced-booking-back" onClick={() => jump(3)}>Review estimate</button>
              <button className="button" onClick={() => jump(2)}>Find a time <ArrowRight aria-hidden="true" /></button>
            </div>
          </section>

          <section aria-labelledby="package-step-2" onFocus={() => setStep(2)}>
            <p className="ced-booking-eyebrow">02 / Find a time</p>
            <h2 id="package-step-2" tabIndex={-1}>Studio availability</h2>
            <p>If you need studio time, choose an opening in Eastern Time.</p>
              <label className="ced-booking-date">
                Choose a date
                <input
                  type="date"
                  min={todayYmdNy()}
                  value={date}
                  onChange={(e) => { setChosenSlot(null); setSlots([]); setDate(e.target.value); }}
                />
              </label>
            <div className="ced-booking-times-head">
              <strong>Openings</strong>
              <button type="button" onClick={checkAvailability} disabled={slotsState === "loading"}>
                Refresh availability
              </button>
            </div>
            {slotsState === "loading" && <p role="status">Checking current openings…</p>}
            {slotsState === "error" && <p role="alert" className="ced-booking-alert">
              We couldn’t check openings. Include your preferred date in your inquiry.
            </p>}
            {slotsState === "idle" && !slots.some(slot => slot.available) &&
              <p role="status">No openings for this date. Try another day.</p>}
            <div className="ced-booking-times" role="group" aria-label="Studio slots in Eastern Time">
              {slots.map(slot => (
                <button key={slot.startUtc} type="button" disabled={!slot.available || slotsState === "loading"}
                  aria-pressed={chosenSlot?.startUtc === slot.startUtc} onClick={() => setChosenSlot(slot)}>
                  {slot.labelNy}
                  <small>{!slot.available ? "Unavailable" : chosenSlot?.startUtc === slot.startUtc ? "Selected" : "Open"}</small>
                </button>
              ))}
            </div>
            <p className="ced-booking-disclosure"><CalendarDays size={16} aria-hidden="true" />
              Selecting a time does not reserve it. The studio confirms your booking separately.</p>
            <div className="ced-booking-actions">
              <button className="ced-booking-back" onClick={() => jump(1)}>Change services</button>
              <button className="button" onClick={() => jump(3)}>Review estimate <ArrowRight aria-hidden="true" /></button>
            </div>
          </section>
        </div>

        <aside className="ced-booking-summary" aria-labelledby="package-step-3" onFocus={() => setStep(3)}>
          <small>03 / Review</small>
          <h2 tabIndex={-1} id="package-step-3">Estimate summary</h2>
          {chosenSlot && <div className="ced-booking-summary-line"><span>Preferred time</span><strong>{chosenSlot.labelNy} ET</strong></div>}
          {quote.lines.length ? (
            <ul className="e11-line-items">
              {quote.lines.map((line) => (
                <li className="ced-booking-summary-line" key={line.slug}>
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

          <fieldset className="e11-schedule ced-booking-pay">
            <legend>Payment preference</legend>
            <label>
              <input
                type="radio"
                name="schedule"
                checked={schedule === "deposit_50"}
                onChange={() => setSchedule("deposit_50")}
              />
              <span>50% deposit</span><strong>{money(quote.depositPct === 50 ? quote.depositCents : Math.ceil(quote.totalCents / 2))}</strong>
            </label>
            <label>
              <input
                type="radio"
                name="schedule"
                checked={schedule === "full_100"}
                onChange={() => setSchedule("full_100")}
              />
              <span>100% full payment</span><strong>{money(quote.totalCents)}</strong>
            </label>
          </fieldset>

          <dl className="e11-totals" aria-live="polite" aria-atomic="true">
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
            <div className="e11-afterpay ced-booking-alert">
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
            Your written agreement will confirm when the balance is due and explain cancellations and refunds.
          </p>
          {hold && <section className="ced-booking-alert" aria-label="Active reservation">
            <h3>Temporary reservation</h3>
            <p>{hold.start_utc ? new Date(hold.start_utc).toLocaleString("en-US",{timeZone:"America/New_York",dateStyle:"medium",timeStyle:"short"}) + " ET" : ""}</p>
            <p>Time remaining: {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2,"0")}</p>
            <p className="fine">Not confirmed. Payment checkout is not yet available.</p>
            <button type="button" className="ced-booking-back" disabled={holdBusy} onClick={() => void release()}>Release reservation</button>
          </section>}
          {holdEnabled && !hold && instantSlug && chosenSlot && <button type="button" className="button" disabled={holdBusy} onClick={() => void reserve()}>{holdBusy ? "Reserving…" : "Hold this time for 15 minutes"}</button>}
          {holdError && <p role="alert">{holdError}</p>}
          <button className="ced-booking-back" onClick={() => jump(1)}>Edit services</button>
          {studioSlug && !hold ? <Link className="button" to={"/booking?" + params}>
            {chosenSlot ? "Review selected session" : "Choose a recording time"}
          </Link> : <Link className="button" to={"/contact?" + inquiry}>
            {chosenSlot ? "Request selected session" : "Request this scope"}
          </Link>}
        </aside>
      </div>
    </div>
  );
}
