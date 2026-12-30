import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Check, Download, Clock3, CalendarDays } from "lucide-react";
import {

  calculateQuote,
  formatNy,

  type PaymentSchedule,
  type SlotWindow,
} from "../e11";
import { useSessions, sessionIds, money, nyDate, openings, studioAction, type StudioHold } from "../studioSessions";
import { Kicker, key, send, catalog as directory } from "../ui";

// CED 01 > 09 > 07 > 12: a booking request remains distinct from a confirmed reservation.
type Stage = 1 | 2 | 3;
const recording = directory.find(item => item.slug === "recording-session")!;

export default function Booking() {
  const [params] = useSearchParams();
  const {catalog, services, state} = useSessions();
  const requested = sessionIds.find(id => id === params.get("session"));
  const initialStart = requested && params.get("start") || "";
  const incoming = useRef(Date.parse(initialStart) > Date.now() ? initialStart : "");
  const [serviceSlug, setServiceSlug] = useState(requested || "recording-2h");
  const [stage, setStage] = useState<Stage>(requested ? 2 : 1);
  const [manualDate, setManualDate] = useState<string | null>(() => incoming.current ? nyDate(new Date(incoming.current)) : null);
  const [foundDate, setFoundDate] = useState("");
  const date = manualDate ?? foundDate;
  const [slot, setSlot] = useState<SlotWindow | null>(null);
  const [slots, setSlots] = useState<SlotWindow[]>([]);
  const [availability, setAvailability] = useState<"idle" | "loading" | "error">("idle");
  const [refresh, setRefresh] = useState(0);
  const [hasOpenedCalendar, setHasOpenedCalendar] = useState(false);
  const [schedule, setSchedule] = useState<PaymentSchedule>(params.get("schedule") === "full_100" ? "full_100" : "deposit_50");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");

  const last = useRef({ body: "", id: "" });
  const heading = useRef<HTMLHeadingElement>(null);

  const [hold, setHold] = useState<StudioHold | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let active = true;
    void studioAction("e11ClientHoldStatus").then(data => {
      if (!active) return;
      setEnabled(data.enabled === true);
      if (data.serverTime) setOffset(data.serverTime * 1000 - Date.now());
      setHold(data.booking ?? null);
    }).catch(() => { /* Guest requests remain available. */ });
    return () => { active = false; };
  }, []);
  const held = hold && hold.service_slug === serviceSlug && hold.start_utc === slot?.startUtc ? hold : null;
  const leadTime = slot ? Date.parse(slot.startUtc) - Date.now() - offset : 0;
  useEffect(() => {
    if (!hold || receipt || busy) return;
    const timer = setTimeout(() => {
      setHold(null);
      if (held) {
        setStage(2);
        setRefresh(v => v + 1);
        setError("Your hold expired. Choose an opening to continue.");
      }
    }, Math.max(0, hold.hold_expires * 1000 - Date.now() - offset));
    return () => clearTimeout(timer);
  }, [hold, held, receipt, busy, offset]);

  async function toggleHold() {
    if (!slot || busy) return;
    setBusy(true);
    setError("");
    try {
      if (held) {
        await studioAction("e11ClientReleaseHold", {id:held.id});
        setHold(null);
        setStage(2);
        setRefresh(v => v + 1);
      } else {
        const result = await studioAction("e11ClientHold", {serviceSlug,startUtc:slot.startUtc});
        setHold({...result.booking, service_slug:serviceSlug, start_utc:result.startUtc, end_utc:result.endUtc});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check your hold in the package builder.");
    } finally { setBusy(false); }
  }

  const service = services.find(item => item.slug === serviceSlug);
  useEffect(() => {
    if (!service && state !== "loading") {
      setStage(1);
      setError("This session is unavailable. Choose another session or contact the studio.");
    }
  }, [service, state]);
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
    if (!hasOpenedCalendar || !service || state === "loading") return;
    const controller = new AbortController();
    const {signal} = controller;
    setAvailability("loading");
    setSlots([]);
    setSlot(null);
    setFoundDate("");
    async function search(item: NonNullable<typeof service>) {
      const today = nyDate();
      if (manualDate !== null && manualDate < today) throw Error();
      const start = new Date(today + "T12:00:00Z");
      for (let i = 0; i < (manualDate ? 1 : 7); i++) {
        const day = manualDate || start.toISOString().slice(0, 10);
        const results = await openings(day, item, signal);
        if (signal.aborted) return;
        if (manualDate || results.some(s => s.available)) {
          setFoundDate(day);
          setSlots(results);
          if (incoming.current) {
            const match = results.find(s => s.available && s.startUtc === incoming.current);
            incoming.current = "";
            if (match) { setSlot(match); setStage(3); }
            else setError("That opening is no longer available. Choose a new time.");
          }
          break;
        }
        start.setUTCDate(start.getUTCDate() + 1);
      }
      setAvailability("idle");
    }
    void search(service).catch(() => { if (!signal.aborted) setAvailability("error"); });
    return () => controller.abort();
  }, [hasOpenedCalendar, manualDate, service, state, refresh]);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [stage, receipt]);

  function changeService(slug: string) {
    if (slug === serviceSlug) return;
    // CED 08: service/duration invalidates slots and quotes, not contact details.
    incoming.current = "";
    setManualDate(null);
    setServiceSlug(slug);
    setHasOpenedCalendar(false);
    setSlot(null);
    setSlots([]);
    setError("");
  }

  function advance(next: Stage) {
    setError("");
    if (next === 1) incoming.current = "";
    setStage(next);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(".ced-booking-progress")?.scrollIntoView({block:"nearest"}));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !service || !slot || !name.trim() || !email.trim()) return;
    setBusy(true);
    setError("");
    try {
      // Recheck the volatile slot. This is NOT a reservation or capacity lock.
      if (held) {
        const preview = await studioAction("e11ClientCheckoutPreview", {id: held.id, schedule});
        if (preview.bookingId !== held.id || preview.totalCents !== quote.totalCents ||
            preview.dueCents !== quote.depositCents || preview.holdExpires * 1000 <= Date.now() + offset) {
          throw Error("The hold or price changed. Release the hold and review current rates.");
        }
      } else {
        const available = await openings(date, service).catch(() => {
          throw Error("Availability could not be rechecked. Your details are saved here.");
        });
        if (!available.some(s => s.available && s.startUtc === slot.startUtc)) {
          setSlot(null);
          setStage(2);
          setRefresh((count) => count + 1);
          throw Error("That opening is no longer available. Choose another time. Your details are preserved.");
        }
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
        ...(held ? ["Temporary hold reference for studio verification: " + held.id] : []),
        "Additional notes: " + (notes.trim() || "None"),
      ].join("\n");
      const data = { name: name.trim(), email: email.trim(), details, slug: recording.slug, revision: recording.revision, schedule: formatNy(slot.startUtc) + " · " + service.durationMin + " min", website: "" };
      const body = JSON.stringify(data);
      if (body !== last.current.body) last.current = { body, id: key() };
      const delivered = await send("/api/intake", { ...data, id: last.current.id });
      if (!delivered?.receipt) throw new Error("The studio did not return a request receipt. Check before submitting again.");
      setReceipt(String(delivered.receipt));
      try { localStorage.setItem("studio-last-session", service.slug); } catch { /* Storage is optional. */ }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to send the request. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const [previous, setPrevious] = useState("");
  useEffect(() => {
    try { setPrevious(localStorage.getItem("studio-last-session") || ""); } catch { /* Private browsing. */ }
  }, []);
  const repeat = services.find(item => item.slug === previous);

  if (receipt) {
    const requestedTime = slot ? formatNy(slot.startUtc) : date;
    const payment = schedule === "full_100" ? "Full payment" : "50% deposit";
    const preparation = service?.kind === "bundle"
      ? "Bring your lyrics, a reference track and your beat preferences."
      : "Bring your lyrics, a reference track and a backing track you have rights to.";
    // Only include public session information and the request reference.
    const summary = [
      "Intervised Studio | Booking request",
      "Reference: " + receipt,
      "The studio received your request. Your appointment is pending confirmation.",
      "No payment was taken.",
      "",
      "Session: " + service?.name,
      "Requested time (New York): " + requestedTime + " (" + date + ")",
      "Estimated total: " + money(quote.totalCents),
      "Payment preference: " + payment,
      "Estimated initial payment: " + money(quote.depositCents),
      "Estimated balance: " + money(quote.balanceDueCents),
      "",
      "Check your email for confirmation of the time, price and terms.",
      preparation,
    ].join("\n");

    return (
      <div className="wrap page ced-booking" data-division="Audio" data-stage={stage}>
        <div className="ced-booking-result" role="status">
          <Check size={30} aria-hidden="true" />
          <Kicker>Studio request received</Kicker>
          <h1 tabIndex={-1} ref={heading}>Your request is in.</h1>
          <p>Reference <strong>{receipt}</strong></p>
          <p>This confirms receipt of your preferred session, not a reserved appointment or payment.
            The studio will confirm availability, pricing and terms.</p>
          <dl className="ced-booking-recap">
            <div><dt>Session</dt><dd>{service?.name}</dd></div>
            <div><dt>Requested time</dt><dd>{requestedTime}</dd></div>
            <div><dt>Estimated total</dt><dd>{money(quote.totalCents)}</dd></div>
            <div><dt>{payment} estimate</dt><dd>{money(quote.depositCents)}</dd></div>
            <div><dt>Estimated balance</dt><dd>{money(quote.balanceDueCents)}</dd></div>
          </dl>
          <p>
            <a className="button" download={`Intervised-${receipt.replace(/[^A-Za-z0-9_-]/g, "")}.txt`}
              href={"data:text/plain;charset=utf-8," + encodeURIComponent(summary)}>
              <Download size={18} aria-hidden="true" /> Save request (.txt)
            </a>
          </p>
          {held && <p>The hold expires at {formatNy(new Date(held.hold_expires * 1000).toISOString())}. <Link to="/packages">Manage hold</Link></p>}
          <h2>Get ready to record</h2>
          <p>Check your email for the studio’s reply. {preparation}{" "}
            Ask the studio about any changes before paying.</p>
          <Link className="text-link" to="/contact">Contact the studio</Link>
          <Link className="button" to="/">Return to Intervised <ArrowRight aria-hidden="true" /></Link>
        </div>
      </div>
    );
  }

  const canProceed = stage === 1 ? !!service && state !== "loading" : stage === 2 ? !!slot : true;
  return (
    <div className="wrap page ced-booking" data-division="Audio" data-stage={stage}>
      <div className="ced-booking-topline">
        <Link to="/services/audio" className="text-link"><ArrowLeft size={16} aria-hidden="true" /> Audio services</Link>
        <span>New York City / Eastern Time</span>
      </div>
      <Kicker>Intervised Studio / Sessions</Kicker>
      <h1 ref={heading} tabIndex={-1}>Make room for <em>your sound.</em></h1>
      <p className="ced-booking-intro">Choose your recording session, find an opening and send your details.
        You will receive a reference; the studio confirms the appointment separately.</p>

      {state === "offline" && <p role="status">Live rates unavailable. The studio will verify your estimate.</p>}
      {hold && !held && <p>You have a temporary hold for {formatNy(hold.start_utc)}. <Link to="/packages">Manage hold</Link></p>}
      <nav className="ced-booking-progress" aria-label="Booking progress">
        {(["Session", "Time", "Details"] as const).map((label, index) => {
          const step = (index + 1) as Stage;
          return (
            <button key={label} type="button" aria-current={stage === step ? "step" : undefined}
              disabled={busy || !!held || step > stage || (step === 3 && !slot)}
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
              {error && <p role="alert">{error} <Link to="/contact">Contact us</Link></p>}
              {repeat && <button type="button" className="text-link" onClick={() => { changeService(repeat.slug); advance(2); }}>Book again · {repeat.name}</button>}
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
              <p><Clock3 size={16} aria-hidden="true" /> {service?.name} · {money(quote.totalCents)} estimated. Times are shown in Eastern Time.</p>
              <label className="ced-booking-date">Choose a date
                <input type="date" min={nyDate()} value={date} onChange={(event) => {
                  incoming.current = "";
                  setError("");
                  setSlot(null);
                  setSlots([]);
                  setAvailability("loading");
                  setManualDate(event.target.value || null);
                  setRefresh(v => v + 1);
                }} required />
              </label>
              <div className="ced-booking-times-head">
                <strong>{manualDate ? "Openings" : "Next openings"}</strong>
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
              {hasOpenedCalendar && state !== "loading" && availability === "idle" && !slots.some((item) => item.available) && (
                <p role="status" className="ced-booking-alert">{manualDate ? "No open studio times for this date." : "No openings in the next seven days."} Choose another day or <Link to="/contact">contact the studio</Link>.</p>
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
              <p>{service?.name} · {slot && formatNy(slot.startUtc)}</p>
              {held ? <div role="status">
                Held until {formatNy(new Date(held.hold_expires * 1000).toISOString())}. Sending a request does not extend the hold.
                <button type="button" className="ced-booking-back" disabled={busy} onClick={toggleHold}>Release hold and change time</button>
              </div> : enabled && !hold && service?.kind !== "bundle" && leadTime >= 48*3600000 && leadTime <= 30*86400000 &&
                <button type="button" className="ced-booking-back" disabled={busy} onClick={toggleHold}>Hold this time for 15 minutes</button>}
              <div className="ced-booking-fields">
                <label>Your name
                  <input required autoComplete="name" disabled={busy} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
                </label>
                <label>Email address
                  <input type="email" required autoComplete="email" disabled={busy} maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
                </label>
                <label>What are you working on? <span>(optional)</span>
                  <textarea disabled={busy} rows={3} maxLength={1400} value={notes} onChange={(event) => setNotes(event.target.value)}
                    placeholder="Track count, style, or anything the engineer should know" />
                </label>
              </div>
              <fieldset disabled={busy} className="ced-booking-pay">
                <legend>Preferred payment schedule</legend>
                <label><input type="radio" name="payment" checked={schedule === "deposit_50"} onChange={() => setSchedule("deposit_50")} />
                  50% deposit estimate <strong>{money(Math.ceil(quote.totalCents / 2))}</strong></label>
                <label><input type="radio" name="payment" checked={schedule === "full_100"} onChange={() => setSchedule("full_100")} />
                  Full payment estimate <strong>{money(quote.totalCents)}</strong></label>
              </fieldset>
              <p className="ced-booking-disclosure">No charge is taken on this page. Exact terms and payment instructions follow studio confirmation. Review cancellation, rescheduling and deposit refund terms with the studio before paying.</p>
              {error && <p className="ced-booking-alert" role="alert">{error}</p>}
              <button type="submit" className="button ced-booking-submit" disabled={busy || !slot || !name.trim()}>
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
          {stage === 3 && <button type="button" className="ced-booking-back" disabled={busy || !!held} onClick={() => advance(2)}>Change date or time</button>}
        </div>

        <aside className="ced-booking-summary" aria-label="Your session summary" aria-live="polite">
          <small>YOUR SESSION</small>
          <h2>{service?.name ?? "Recording session"}</h2>
          <div className="ced-booking-summary-line"><span>Duration</span><strong>{service?.durationMin ?? 120} min</strong></div>
          <div className="ced-booking-summary-line"><span>Time</span><strong>{slot ? formatNy(slot.startUtc) : "Choose a time"}</strong></div>
          <div className="ced-booking-summary-line"><span>Estimated total</span><strong>{money(quote.totalCents)}</strong></div>
          <div className="ced-booking-summary-total"><span>{stage === 3 ? "Estimated first payment" : "50% deposit estimate"}</span><strong>{money(stage === 3 ? quote.depositCents : Math.ceil(quote.totalCents / 2))}</strong></div>
          <p>Price shown for planning. The selected time is not reserved until the studio confirms it.</p>
        </aside>
      </div>
    </div>
  );
}
