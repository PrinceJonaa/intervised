import { isPublicSampleLink } from "../sample-link";
import { tracks } from "../tracks";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useParams, Link, useSearchParams } from "react-router";
import { Check, ArrowRight } from "lucide-react";
import {
  Back,
  Button,
  catalog,
  key,
  Kicker,
  Missing,
  send,
  useInteractive,
} from "../ui";
import { path } from "../model";
export default function Request() {
  const interactive = useInteractive();
  const { slug = "contact" } = useParams(),
    [params] = useSearchParams();
  const notes=useLocation().state?.notes;
  const topic = params.get("topic") ?? "";
  const service = catalog.find((s) => s.slug === slug),
    custom = slug === "custom",
    contact = slug === "contact",
    session = service?.model === "session";
  const review = contact
    ? tracks.find(([name]) => name === params.get("review"))
    : undefined;
  const packageRequest = contact && !review && topic.startsWith("Package estimate\n") && params.has("edit");
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(""),
    [error, report] = useState("");
  const receipt = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (done) receipt.current?.focus({ preventScroll: true });
  }, [done]);
  const last = useRef({ body: "", id: "" });
  if (!custom && !contact && !service) return <Missing />;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    report("");
    const fields = new FormData(e.currentTarget);
    if (review) {
      const sample = String(fields.get("sample")).trim();
      const role = String(fields.get("role")).trim();
      const result = String(fields.get("result")).trim();
      if (!isPublicSampleLink(sample)) {
        report("Use a valid HTTPS link without an embedded username or password.");
        setBusy(false);
        e.currentTarget.querySelector<HTMLInputElement>('input[name="sample"]')?.focus();
        return;
      }
      if (role.length < 10 || result.length < 10) {
        report(
          "Use an HTTPS link and at least ten characters for each explanation.",
        );
        setBusy(false);
        return;
      }
      fields.set(
        "details",
        [
          "Academy review request — " + review[0] + " / " + review[1],
          "Sample: " + sample,
          "Contribution: " + role,
          "Check: " + review[3],
          "Result: " + result,
          fields.has("followup")
            ? "Contact me about contributing."
            : "Feedback only.",
        ].join("\n"),
      );
      for (const field of ["sample", "role", "result", "followup"])
        fields.delete(field);
    }
    const data = {
      ...Object.fromEntries(fields),
      slug,
      revision: service?.revision ?? 0,
    };
    const body = JSON.stringify(data);
    if (last.current.body !== body) last.current = { body, id: key() };
    try {
      const result = await send("/api/intake", {
        ...data,
        id: last.current.id,
      });
      setDone(result.receipt);
      window.scrollTo(0, 0);
    } catch (e) {
      report(
        e instanceof Error &&
          !(e instanceof TypeError) &&
          e.name !== "TimeoutError"
          ? e.message
          : "Couldn’t reach the studio. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (done)
    return (
      <div className={packageRequest ? "wrap page ced-booking ced-booking-result" : "wrap page narrow"} role="status">
        <Check size={48} color="var(--accent)" />
        <h1 ref={receipt} tabIndex={-1}>Request received.</h1>
        <p>
          {packageRequest ? "Package request" : service?.name || (custom ? "Custom project" : "Inquiry")} · Reference{" "}
          <strong>{done}</strong>
        </p>
        <p className="lead">
          Your message is in our studio inbox. Keep your reference for
          follow-up. This confirms receipt only. No booking, payment or
          agreement has been made. We’ll confirm any dates and costs with you
          separately.
        </p>
        <Button to="/">Back home</Button>
      </div>
    );
  return (
    <div className={packageRequest ? "wrap page ced-booking package-request" : "wrap page"}>
      {packageRequest ? (
        <div className="ced-booking-topline">
          <Back to={"/packages?" + new URLSearchParams(params.get("edit") || "")}>Edit package</Back>
          <span>New York City / Eastern Time</span>
        </div>
      ) : review ? (
        <Back to={"/academy?track=" + review[0]}>Academy</Back>
      ) : (
        <Back to={service ? path(service) : "/"}>
          {service?.name || "Home"}
        </Back>
      )}
      <div className={packageRequest ? "ced-booking-layout" : "split"}>
        {packageRequest ? (
          <div className="ced-booking-work">
            <Kicker>Intervised Studio / Packages</Kicker>
            <h1>Request your <em>package.</em></h1>
            <p className="ced-booking-intro">Review your selections and add any project notes. The studio will confirm pricing and availability before you commit.</p>
            <p>No payment is taken and no time is reserved by sending this request.</p>
          </div>
        ) : <div>
          <Kicker>{service?.division || "Intervised"}</Kicker>
          <h1>
            {custom
              ? "Start a custom project"
              : contact
                ? review
                  ? "Request a review"
                  : "Get in touch"
                : session
                  ? "Request a session"
                  : "Request service"}
          </h1>
          {service && (
            <>
              <h2>{service.name}</h2>
              {session && <a className="text-link" href="/booking?session=recording-2h">See rates and choose a time</a>}
              <p>{service.deliverable}</p>
            </>
          )}
          <p>
            {custom
              ? "Tell us where you want to go. Include a budget range and target date if you know them."
              : contact
                ? review
                  ? review[0] + " · " + review[1]
                  : "Ask a question or tell us how you’d like to participate."
                : service?.needs}
          </p>
          {review ? (
            <>
              <h2>Check your work</h2>
              <p>{review[3]}</p>
              <p>
                Share only work you have permission to show. Use a view-only
                link without passwords or private client material.
              </p>
              <p className="fine">
                Your request goes to the studio inbox. Public credit requires a
                separate review and your permission.
              </p>
            </>
          ) : (
            <p className="fine">
              An inquiry is free. We’ll confirm availability and send a quote
              before you commit.
            </p>
          )}
          <a className="text-link" href="mailto:contact@intervised.com">
            contact@intervised.com
          </a>
        </div>}
        <form
          className={packageRequest ? "ced-booking-fields" : "panel"}
          method="post"
          action="/api/intake"
          aria-busy={busy}
          onSubmit={submit}
        >
          <label className="trap" aria-hidden="true">
            Leave this blank
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
          <label>
            Your name
            <input
              autoComplete="name"
              name="name"
              required
              maxLength={100}
              pattern=".*\S.*"
            />
          </label>
          <label>
            Email address
            <input
              autoComplete="email"
              type="email"
              required
              name="email"
              maxLength={254}
            />
          </label>
          {session && (
            <label>
              Preferred date and time
              <input
                name="schedule"
                placeholder="e.g. Next Friday after 5 pm ET"
                required
                maxLength={140}
              />
            </label>
          )}
          {review ? (
            <>
              <label>
                Work sample link
                <input
                  type="url"
                  required
                  name="sample"
                  aria-describedby="sample-help"
                  maxLength={600}
                  placeholder="https://"
                />
              </label>
              <p id="sample-help" className="fine">
                Share a public HTTPS link without sign-in details.
              </p>
              <label>
                What did you make yourself?
                <textarea
                  name="role"
                  required
                  minLength={10}
                  maxLength={850}
                  rows={3}
                  placeholder="Describe your part and credit anyone who helped."
                />
              </label>
              <label>
                What happened when you tested it?
                <textarea
                  name="result"
                  required
                  minLength={10}
                  maxLength={850}
                  rows={3}
                  placeholder="Include a specific result and anything still unresolved."
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  style={{ width: "auto" }}
                  name="followup"
                />{" "}
                Contact me about contributing to a project
              </label>
            </>
          ) : (
            <label>
              {custom
                ? "Project goal"
                : contact
                  ? packageRequest ? "Package details and notes" : "Your message"
                  : slug === "website-bug-fix"
                    ? "Issue details"
                    : "Project details"}
              <textarea
                name="details"
                rows={packageRequest ? 10 : 5}
                minLength={10}
                maxLength={3000}
                required
                defaultValue={
                  slug==="api-integration" && typeof notes==="string" ? notes : packageRequest ? topic.slice(0, 3000) : contact && topic ? topic.slice(0, 120) + " — " : ""
                }
                placeholder={
                  contact
                    ? "How can we help?"
                    : "What would you like to accomplish?"
                }
              />
            </label>
          )}
          {custom && (
            <div className="duo">
              <label>
                Budget (optional)
                <input name="budget" maxLength={100} />
              </label>
              <label>
                Timing (optional)
                <input name="timing" maxLength={100} />
              </label>
            </div>
          )}
          <p className="fine">
            Please leave out passwords, private links and sensitive records.{" "}
            <Link to="/privacy">Privacy</Link>
          </p>
          {error && (
            <p className="error" role="alert">
              {error}{" "}
              <a href="mailto:contact@intervised.com">Email the studio</a>
            </p>
          )}
          <button disabled={!interactive || busy} className="button">
            {busy
              ? "Sending…"
              : review
                ? "Send review request"
                : contact
                  ? packageRequest ? "Send package request" : "Send message"
                  : "Submit request"}
            <ArrowRight aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
