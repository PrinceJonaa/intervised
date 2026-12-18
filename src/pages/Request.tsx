import { useRef, useState, type FormEvent } from "react";
import { useParams, Link, useSearchParams } from "react-router";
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
  const topic = params.get("topic");
  const service = catalog.find((s) => s.slug === slug),
    custom = slug === "custom",
    contact = slug === "contact",
    session = service?.model === "session";
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(""),
    [error, report] = useState("");
  const last = useRef({ body: "", id: "" });
  if (!custom && !contact && !service) return <Missing />;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    report("");
    const data = {
      ...Object.fromEntries(new FormData(e.currentTarget)),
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
      <div className="wrap page narrow" role="status">
        <Check size={48} color="var(--accent)" />
        <h1>Request received.</h1>
        <p>
          {service?.name || (custom ? "Custom project" : "Inquiry")} · Reference{" "}
          <strong>{done}</strong>
        </p>
        <p className="lead">
          Your message is in our studio inbox. Keep your reference for
          follow-up. We’ll confirm any dates and costs with you separately.
        </p>
        <Button to="/">Back home</Button>
      </div>
    );
  return (
    <div className="wrap page">
      <Back to={service ? path(service) : "/"}>{service?.name || "Home"}</Back>
      <div className="split">
        <div>
          <Kicker>{service?.division || "Intervised"}</Kicker>
          <h1>
            {custom
              ? "Start a custom project"
              : contact
                ? "Get in touch"
                : session
                  ? "Request a session"
                  : "Request service"}
          </h1>
          {service && (
            <>
              <h2>{service.name}</h2>
              <p>{service.deliverable}</p>
            </>
          )}
          <p>
            {custom
              ? "Tell us where you want to go. Include a budget range and target date if you know them."
              : contact
                ? "Ask a question or tell us how you’d like to participate."
                : service?.needs}
          </p>
          <p className="fine">
            An inquiry is free. We’ll confirm availability and send a quote
            before you commit.
          </p>
          <a className="text-link" href="mailto:contact@intervised.com">
            contact@intervised.com
          </a>
        </div>
        <form
          className="panel"
          method="post"
          action="/api/intake"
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
          <label>
            {custom
              ? "Project goal"
              : contact
                ? "Your message"
                : slug === "website-bug-fix"
                  ? "Issue details"
                  : "Project details"}
            <textarea
              name="details"
              rows={5}
              minLength={10}
              maxLength={3000}
              required
              defaultValue={contact && topic ? topic.slice(0, 120) + " — " : ""}
              placeholder={
                contact
                  ? "How can we help?"
                  : "What would you like to accomplish?"
              }
            />
          </label>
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
            {busy ? "Sending…" : contact ? "Send message" : "Submit request"}
            <ArrowRight />
          </button>
        </form>
      </div>
    </div>
  );
}
