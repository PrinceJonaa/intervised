import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, Check, Clock3, CalendarDays } from "lucide-react";
import {
  INITIAL_E11_CATALOG,
  calculateQuote,
  formatNy,
  type CatalogItem,
  type PaymentSchedule,
  type SlotWindow,
} from "../e11";
import { Kicker, key, send } from "../ui";

// CED 01 > 09 > 07 > 12: a booking request remains distinct from a confirmed reservation.
type Stage = 1 | 2 | 3;
const money = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const nyDay = (offsetDays: number) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() + offsetDays * 86400000));

const allowedSlugs = [
  "recording-1h",
  "recording-2h",
  "recording-4h",
  "complete-song-package",
] as const;

export default function Booking() {
  const [catalog, setCatalog] = useState<CatalogItem[]>(INITIAL_E11_CATALOG);
  const [serviceSlug, setServiceSlug] = useState<string>("recording-2h");
  const [stage, setStage] = useState<Stage>(1);
  const [date, setDate] = useState(() => nyDay(3));
  const [slot, setSlot] = useState<SlotWindow | null>(null);
  const [slots, setSlots] = useState<SlotWindow[]>([]);
  const [availability, setAvailability] = useState<"idle" | "loading" | "error">("idle");
  const [refresh, setRefresh] = useState(0);
  const [hasOpenedCalendar, setHasOpenedCalendar] = useState(false);
  const [schedule, setSchedule] = useState<PaymentSchedule>("deposit_50");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const [catalogWarning, setCatalogWarning] = useState(false);
  const last = useRef({ body: "", id: "" });
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/catalog", { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Catalog unavailable");
        return response.json();
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.items)) throw new Error("Invalid catalog");
        const merged = new Map(INITIAL_E11_CATALOG.map((item) => [item.slug, item]));
        for (const item of data.items as CatalogItem[]) {
          if (item && typeof item.slug === "string") merged.set(item.slug, item);
        }
        setCatalog(Array.from(merged.values()));
      })
      .catch(() => { if (!controller.signal.aborted) setCatalogWarning(true); });
    return () => controller.abort();
  }, []);

  const services = allowedSlugs
    .map((slug) => catalog.find((item) => item.slug === slug))
    .filter((item): item is CatalogItem =>
      !!item && item.state === "published" && !item.quoteOnly && item.priceCents > 0 &&
      item.resources.includes("studio-a") && item.durationMin > 0,
    );
  const service = services.find((item) => item.slug === serviceSlug) ?? services[0];
  const quote = useMemo(
    () => calculateQuote({
      catalog,
      selectedSlugs: service?.kind === "bundle" || !service ? [] : [service.slug],
      bundleSlug: service?.kind === "bundle" ? service.slug : null,
      schedule,
      merchantAfterpayEligible: false,
    }),
    [catalog, service, schedule],
  );

  useEffect(() => { if (stage === 2) setHasOpenedCalendar(true); }, [stage]);

  useEffect(() => {
    if (!hasOpenedCalendar || !service) return;
    const controller = new AbortController();
    setAvailability("loading");
    setSlots([]);
    setSlot(null);
    void fetch(
      "/api/availability?resource=studio-a&date=" + encodeURIComponent(date) +
        "&duration=" + service.durationMin,
      { cache: "no-store", signal: controller.signal },
    ).then(async (response) => {
      if (!response.ok) throw new Error("Availability unavailable");
      const data = await response.json();
      if (!Array.isArray(data.slots)) throw new Error("Invalid availability");
      return data.slots as SlotWindow[];
    }).then((available) => {
      if (controller.signal.aborted) return;
      setSlots(available);
      setAvailability("idle");
    }).catch(() => {
      if (!controller.signal.aborted) setAvailability("error");
    });
    return () => controller.abort();
  }, [hasOpenedCalendar, date, service?.slug, service?.durationMin, refresh]);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [stage, receipt]);

  function changeService(slug: string) {
    if (slug === serviceSlug) return;
    // CED 08: service/duration invalidates slots and quotes, not contact details.
    setServiceSlug(slug);
    setHasOpenedCalendar(false);
    setSlot(null);
    setSlots([]);
    setError("");
  }

  function advance(next: Stage) {
    setError("");
    setStage(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !service || !slot || !name.trim() || !email.trim()) return;
    setBusy(true);
    setError("");
    try {
      // Recheck the volatile slot. This is NOT a reservation or capacity lock.
      const response = await fetch(
        "/api/availability?resource=studio-a&date=" + encodeURIComponent(date) +
          "&duration=" + service.durationMin,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("Availability could not be rechecked. Your details are saved here.");
      const result = await response.json();
      if (!Array.isArray(result.slots) ||
          !result.slots.some((candidate: SlotWindow) =>
            candidate.startUtc === slot.startUtc && candidate.available)) {
        setSlot(null);
        setStage(2);
        setRefresh((count) => count + 1);
        throw new Error("That opening is no longer available. Choose another time; your details are preserved.");
      }
      const details = [
        "Studio booking request (not a confirmed appointment)",
        "Service: " + service.name + " [" + service.slug + "]",
        "Preferred date: " + date + " (America/New_York)",
        "Preferred slot: " + formatNy(slot.startUtc) + " [" + slot.startUtc + "]",
        "Duration: " + service.durationMin + " minutes",
        "Estimated total: " + money(quote.totalCents),
        "Preferred payment schedule: " + (schedule === "full_100" ? "100% full payment" : "50% deposit"),
        "Estimated initial amount: " + money(quote.depositCents),
        "Estimated balance: " + money(quote.balanceDueCents),
        "Additional notes: " + (notes.trim() || "None"),
      ].join("\n");
      const data = { name: name.trim(), email: email.trim(), details, slug: "contact", revision: 0, website: "" };
      const body = JSON.stringify(data);
      if (body !== last.current.body) last.current = { body, id: key() };
      const delivered = await send("/api/intake", { ...data, id: last.current.id });
      if (!delivered?.receipt) throw new Error("The studio did not return a request receipt. Check before submitting again.");
      setReceipt(String(delivered.receipt));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to send the request. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (receipt) return (
    <div className="wrap page ced-booking" data-division="Audio">
      <div className="ced-booking-result" role="status">
        <Check size={30} aria-hidden="true" />
        <Kicker>Studio request received</Kicker>
        <h1 tabIndex={-1} ref={heading}>Your request is in.</h1>
        <p>Reference <strong>{receipt}</strong></p>
        <p>This confirms receipt of your preferred session, not a reserved appointment or payment.
          The studio will confirm availability, pricing and terms.</p>
        <dl className="ced-booking-recap">
          <div><dt>Session</dt><dd>{service?.name}</dd></div>
          <div><dt>Requested time</dt><dd>{slot ? formatNy(slot.startUtc) : date}</dd></div>
          <div><dt>Estimated total</dt><dd>{money(quote.totalCents)}</dd></div>
        </dl>
        <Link className="button" to="/">Return to Intervised <ArrowRight aria-hidden="true" /></Link>
      </div>
    </div>
  );

  const canProceed = stage === 1 ? !!service : stage === 2 ? !!slot : true;
  return (
    <div className="wrap page ced-booking" data-division="Audio">
      <div className="ced-booking-topline">
        <Link to="/services/audio" className="text-link"><ArrowLeft size={16} aria-hidden="true" /> Audio services</Link>
        <span>New York City / Eastern Time</span>
      </div>
      <Kicker>Intervised Studio / Sessions</Kicker>
      <h1 ref={heading} tabIndex={-1}>Make room for <em>your sound.</em></h1>
      <p className="ced-booking-intro">Choose your recording session, find an opening and send your details.
        You will receive a reference; the studio confirms the appointment separately.</p>

      <nav className="ced-booking-progress" aria-label="Booking progress">
        {(["Session", "Time", "Details"] as const).map((label, index) => {
          const step = (index + 1) as Stage;
          return (
            <button key={label} type="button" aria-current={stage === step ? "step" : undefined}
              disabled={step > stage || (step === 3 && !slot)}
              onClick={() => advance(step)}>
              <small>0{step}</small><span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="ced-booking-layout">
        <div className="ced-booking-work">
          {stage === 1 && (
            <section aria-labelledby="ced-service-heading">
              <p className="ced-booking-eyebrow">01 / Choose your session</p>
              <h2 id="ced-service-heading">What are we recording?</h2>
              <p>Select one session. You can change it later without losing your contact details.</p>
              {catalogWarning && <p className="ced-booking-alert" role="status">Catalog is temporarily unavailable. Prices shown are estimates and will be rechecked.</p>}
              <div className="ced-booking-service-list">
                {services.map((item) => (
                  <button type="button" key={item.slug} onClick={() => changeService(item.slug)}
                    aria-pressed={service?.slug === item.slug} className="ced-booking-service">
                    <span className="ced-booking-service-mark" aria-hidden="true" />
                    <span><strong>{item.name}</strong><small>{item.summary}</small></span>
                    <span className="ced-booking-price">{money(item.priceCents)}</span>
                  </button>
                ))}
              </div>
              <Link to="/packages" className="ced-booking-secondary-link">Need mixing, visuals or a custom package? Open the full service builder <ArrowRight size={16} aria-hidden="true" /></Link>
            </section>
          )}

          {stage === 2 && (
            <section aria-labelledby="ced-time-heading">
              <p className="ced-booking-eyebrow">02 / Find a time</p>
              <h2 id="ced-time-heading">Your next session starts here.</h2>
              <p><Clock3 size={16} aria-hidden="true" /> {service?.durationMin} minutes of recording. Times are shown in Eastern Time.</p>
              <label className="ced-booking-date">Choose a date
                <input type="date" min={nyDay(0)} value={date} onChange={(event) => { setSlot(null); setSlots([]); setAvailability("loading"); setDate(event.target.value); }} required />
              </label>
              <div className="ced-booking-times-head">
                <strong>Openings</strong>
                <button type="button" onClick={() => setRefresh((count) => count + 1)}>Refresh availability</button>
              </div>
              {error && <p className="ced-booking-alert" role="alert">{error}</p>}
              {availability === "loading" && <p role="status">Checking current openings…</p>}
              {availability === "error" && (
                <div className="ced-booking-alert" role="alert">
                  Availability could not be loaded. No appointment has been selected.
                  <button type="button" onClick={() => setRefresh((count) => count + 1)}>Try again</button>
                </div>
              )}
              {availability === "idle" && !slots.some((item) => item.available) && (
                <p role="status" className="ced-booking-alert">No open studio times for this date. Choose another day or <Link to="/contact">contact the studio</Link>.</p>
              )}
              {availability === "idle" && slots.length > 0 && (
                <div className="ced-booking-times" role="group" aria-label="Available session times">
                  {slots.map((window) => (
                    <button type="button" key={window.startUtc} disabled={!window.available}
                      aria-pressed={slot?.startUtc === window.startUtc}
                      onClick={() => setSlot(window)}>
                      <span>{new Date(window.startUtc).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" })}</span>
                      <small>{window.available ? (slot?.startUtc === window.startUtc ? "Selected" : "Open") : "Taken"}</small>
                    </button>
                  ))}
                </div>
              )}
              <p className="ced-booking-disclosure"><CalendarDays size={16} aria-hidden="true" />
                Selecting a time is not a hold. The studio confirms your request before it becomes a booking.</p>
            </section>
          )}

          {stage === 3 && (
            <form onSubmit={submit} aria-busy={busy} aria-labelledby="ced-details-heading">
              <p className="ced-booking-eyebrow">03 / Contact and review</p>
              <h2 id="ced-details-heading">Almost there.</h2>
              <p>Your session and time are carried forward. Review them before sending your request.</p>
              <div className="ced-booking-fields">
                <label>Your name
                  <input required autoComplete="name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
                </label>
                <label>Email address
                  <input type="email" required autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
                </label>
                <label>What are you working on? <span>(optional)</span>
                  <textarea rows={3} maxLength={1400} value={notes} onChange={(event) => setNotes(event.target.value)}
                    placeholder="Track count, style, or anything the engineer should know" />
                </label>
              </div>
              <fieldset className="ced-booking-pay">
                <legend>Preferred payment schedule</legend>
                <label><input type="radio" name="payment" checked={schedule === "deposit_50"} onChange={() => setSchedule("deposit_50")} />
                  50% deposit estimate <strong>{money(Math.ceil(quote.totalCents / 2))}</strong></label>
                <label><input type="radio" name="payment" checked={schedule === "full_100"} onChange={() => setSchedule("full_100")} />
                  Full payment estimate <strong>{money(quote.totalCents)}</strong></label>
              </fieldset>
              <p className="ced-booking-disclosure">No charge is taken on this page. Exact terms and payment instructions follow studio confirmation. Do not include sensitive information.</p>
              {error && <p className="ced-booking-alert" role="alert">{error}</p>}
              <button type="submit" className="button ced-booking-submit" disabled={busy || !slot}>
                {busy ? "Checking and sending…" : "Send booking request"} <ArrowRight size={18} aria-hidden="true" />
              </button>
            </form>
          )}

          {stage !== 3 && (
            <div className="ced-booking-actions">
              {stage === 2 && <button type="button" className="ced-booking-back" onClick={() => advance(1)}>Change session</button>}
              <button type="button" className="button" disabled={!canProceed || availability === "loading" && stage === 2}
                onClick={() => advance((stage + 1) as Stage)}>
                {stage === 1 ? "Find a time" : "Continue with this time"} <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          )}
          {stage === 3 && <button type="button" className="ced-booking-back" onClick={() => advance(2)}>Change date or time</button>}
        </div>

        <aside className="ced-booking-summary" aria-label="Your session summary" aria-live="polite">
          <small>YOUR SESSION</small>
          <h2>{service?.name ?? "Recording session"}</h2>
          <div className="ced-booking-summary-line"><span>Duration</span><strong>{service?.durationMin ?? 120} min</strong></div>
          <div className="ced-booking-summary-line"><span>Time</span><strong>{slot ? formatNy(slot.startUtc) : "Choose a time"}</strong></div>
          <div className="ced-booking-summary-line"><span>Estimated total</span><strong>{money(quote.totalCents)}</strong></div>
          <div className="ced-booking-summary-total"><span>{stage === 3 ? "Preferred amount due" : "50% deposit estimate"}</span><strong>{money(stage === 3 ? quote.depositCents : Math.ceil(quote.totalCents / 2))}</strong></div>
          <p>Price shown for planning. The selected time is not reserved until the studio confirms it.</p>
        </aside>
      </div>
    </div>
  );
}
