import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { actions, questions, type Fields, type Project } from "../academy";
import { Kicker } from "../ui";
import { Knowledge } from "./Knowledge";
type Board = { sessionUntil?: number; people: string[]; projects: Project[] };
async function request(payload: object = {}): Promise<Board> {
  const r = await fetch("/api/session", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "academy", ...payload }),
  });
  if (!r.ok)
    throw Error(
      r.status === 400 || r.status === 409
        ? (await r.json()).error
        : "Sign in with an active Academy assignment to see private work.",
    );
  const board = await r.json();
  if (!Array.isArray(board.projects) || !Array.isArray(board.people))
    throw Error();
  return board;
}
function RecordFields({ data }: { data: Fields }) {
  return (
    <dl>
      {Object.entries(data).map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
function Form({
  step,
  submit,
  busy,
}: {
  step: string;
  submit: (data: Fields) => void;
  busy: boolean;
}) {
  const [change, set] = useState("");
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submit(Object.fromEntries(new FormData(e.currentTarget)) as Fields);
  }
  return (
    <form
      onSubmit={onSubmit}
      onChange={(e) => {
        if (step === "Experiment") {
          const f = new FormData(e.currentTarget);
          set(
            f.get("Baseline") && f.get("Observed value")
              ? String(
                  Number(f.get("Observed value")) - Number(f.get("Baseline")),
                )
              : "",
          );
        }
      }}
    >
      <h3>{step}</h3>
      {step === "Verify" && (
        <p>
          Enter whole minutes or Unknown for each support measure. Categories
          can overlap.
        </p>
      )}
      {step === "Review" && (
        <p>
          Use the experiment number shown in history. Choose Candidate only
          after testing. This permits reuse within this project.
        </p>
      )}
      {step === "Reuse" && (
        <p>
          Record a use or restoration of a reviewed candidate by its original
          experiment number.
        </p>
      )}
      {step === "Grant" && (
        <p>
          Allow this participant to record comparisons for this project only. Up
          to 72 hours and 20 runs.
        </p>
      )}
      {step === "Check" && (
        <p>
          Explain each check. For missing or unknown items include who can
          resolve it and the next step.
        </p>
      )}
      {step === "Credit" && (
        <p>
          Allow the studio to consider this attribution for the verified work.
          Publication needs separate editorial approval. You can withdraw
          consent.
        </p>
      )}
      {step === "Withdraw" && (
        <p>
          Remove permission for future credit. Your private evidence stays in
          the project history.
        </p>
      )}
      {step === "Propose" && (
        <p>
          Practice projects only. Record the agreed terms and reference any
          separate paid agreement. Never include passwords or private access
          links.
        </p>
      )}
      {Object.entries(questions[step]).map(([field, options]) => (
        <label key={field}>
          {field}
          {options.length ? (
            <select required name={field}>
              <option value="">Select…</option>
              {options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : /hours|Run limit|Experiment revision|Baseline$|Observed value/i.test(
              field,
            ) ? (
            <input type="number" step="any" required name={field} />
          ) : (
            <textarea rows={2} required maxLength={600} name={field} />
          )}
        </label>
      ))}
      {change && <p role="status">Change from baseline · {change}</p>}
      <button disabled={busy} className="button">
        Save {step.toLowerCase()}
      </button>
    </form>
  );
}
function Evidence({ projects }: { projects: Project[] }) {
  const records = projects
    .filter((p) => !p.lead)
    .flatMap((p) => p.events.filter((e) => e.step === "Verify"));
  if (!records.length) return null;
  return (
    <details>
      <summary>Verified work and support</summary>
      <p>
        Independent observations ·{" "}
        {records.filter((r) => r.data.Observation === "Independent").length} of{" "}
        {records.length} verified projects
      </p>
      {[
        "Founder intervention minutes",
        "Coordination minutes",
        "Rework minutes",
      ].map((k) => {
        const measured = records.filter(
          (r) => r.data[k] !== undefined && r.data[k] !== "Unknown",
        );
        return (
          <p key={k}>
            {k} ·{" "}
            {measured.length
              ? measured.reduce((n, r) => n + Number(r.data[k]), 0)
              : "Unknown"}{" "}
            across {measured.length} of {records.length} projects ·{" "}
            {records.length - measured.length} unknown
          </p>
        );
      })}
      {records.map((r, i) => (
        <p key={i}>
          {r.data["Capability and context"]} · {r.data.Observation} ·{" "}
          {r.data["Acceptance evidence"]}
        </p>
      ))}
    </details>
  );
}
export default function Learning() {
  const location = useLocation();
  const [params] = useSearchParams(),
    view = params.get("view") || "Home",
    lab = view === "Lab";
  const [board, set] = useState<Board>(),
    [busy, wait] = useState(true),
    [message, say] = useState(""),
    [label, choose] = useState(""),
    [open, pick] = useState("");
  useEffect(() => {
    let active = true;
    function clear() {
      active = false;
      set(undefined);
      say("Refresh to confirm access.");
      wait(false);
    }
    const timer = setTimeout(clear, 15 * 60 * 1000);
    window.addEventListener("pagehide", clear);
    request()
      .then((b) => {
        if (active) set(b);
      })
      .catch(() => {
        if (active)
          say("Private work requires an active studio session and assignment.");
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("pagehide", clear);
    };
  }, []);
  useEffect(() => {
    if (!board?.sessionUntil) return;
    const timer = setTimeout(
      () => {
        set(undefined);
        say("Session expired. Sign in again.");
      },
      Math.max(0, board.sessionUntil * 1000 - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [board]);
  async function save(payload: object) {
    wait(true);
    say("");
    try {
      set(await request(payload));
      pick("");
      choose("");
      say("Project updated.");
    } catch (e) {
      const s = (e as Error).message;
      if (!s || s.startsWith("Sign in") || e instanceof TypeError)
        set(undefined);
      say(s || "Could not confirm access.");
    } finally {
      wait(false);
    }
  }
  const projects = board?.projects || [];
  const context =
    projects.find((p) => p.id === location.state?.project)?.events[0].data
      .Objective ||
    params.get("q") ||
    "";
  return (
    <div className="wrap page narrow academy7">
      <Kicker>Academy / Workspace</Kicker>
      <h1>
        {lab
          ? "Private Lab"
          : view === "Projects"
            ? "My projects"
            : view === "Learn"
              ? "Find a method"
              : "Learn by doing"}
      </h1>
      <nav className="tabs academy-desk-tabs" aria-label="Academy workspace">
        {["Home", "Learn", "Projects", "Lab"].map((t) => (
          <Link
            className="text-link"
            aria-current={t === view ? "page" : undefined}
            key={t}
            to={"?view=" + t}
          >
            {t}
          </Link>
        ))}
        <Link className="text-link" to="/account">
          Account
        </Link>
      </nav>
      {view === "Learn" ? (
        <Knowledge key={context} context={context} />
      ) : (
        <>
          <p className="lead">
            {lab
              ? "Compare a result against its baseline. Every recorded run belongs to one project."
              : "Work from a real brief, show what you made and keep the evidence behind your credit."}
          </p>
          <p role="status">{busy ? "Checking workspace…" : message}</p>
          {!board && !busy && (
            <div className="ways">
              <Link to="/account">Sign in through Account</Link>
              <Link to="/academy">Explore practice tracks</Link>
              <Link to="/lab">Visit the public Lab</Link><Link to="/systems">Explore studio applications</Link>
            </div>
          )}
          {board && (
            <>
              <button
                className="text-link"
                disabled={busy}
                onClick={() => save({})}
              >
                Refresh projects
              </button>
              {view === "Home" && (
                <div className="panel stack">
                  <h2>My progress</h2>
                  <Evidence projects={projects} />
                  <p>
                    {
                      projects.filter(
                        (p) =>
                          !p.lead && ["Verified", "Closed"].includes(p.phase),
                      ).length
                    }{" "}
                    verified projects ·{" "}
                    {projects.filter((p) => !p.lead && p.consent).length}{" "}
                    approved credits
                  </p>
                  <p>
                    Verification applies to the work described. Access and
                    client assignments require separate approval.
                  </p>
                </div>
              )}
              {!lab && board.people.length > 0 && (
                <details className="rule">
                  <summary>Propose a project</summary>
                  <label>
                    Participant
                    <select
                      value={label}
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option value="">Choose a team member</option>
                      {board.people.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  {label && board.people.includes(label) && (
                    <Form
                      key={label}
                      step="Propose"
                      submit={(data) => save({ step: "Propose", data, label })}
                      busy={busy}
                    />
                  )}
                </details>
              )}
              {!projects.length && <div className="private-empty"><h3>No projects assigned yet</h3><p>Practice independently while your project lead arranges an assignment.</p><Link to="/academy">Explore practice tracks</Link></div>}
              {projects.map((p) => {
                const brief = p.events[0].data,
                  grant = p.remaining > 0 && p.expires > Date.now() / 1000;
                const available = actions(p.phase, p.lead, p.consent).filter(
                  (a) =>
                    lab ===
                      [
                        "Grant",
                        "Revoke",
                        "Experiment",
                        "Review",
                        "Reuse",
                      ].includes(a) &&
                    (a !== "Experiment" || grant),
                );
                return (
                  <article className="panel stack" key={p.id}>
                    <Kicker>
                      {p.lead ? p.label : "My assignment"} · {p.phase}
                    </Kicker>
                    <h2>{brief.Objective}</h2>
                    <p>{brief.Deliverable}</p>
                    <p>Review against · {brief["Acceptance criteria"]}</p>
                    {lab && (
                      <p>
                        {grant
                          ? p.remaining +
                            " runs left until " +
                            new Date(p.expires * 1000).toLocaleString()
                          : "No active run allowance. The project lead can grant access during active work."}
                      </p>
                    )}
                    <details>
                      <summary>Brief and terms</summary>
                      <RecordFields data={brief} />
                    </details>
                    {p.events.slice(1).map((v, i) => (
                      <details key={i} open={i === p.events.length - 2}>
                        <summary>
                          #{i + 2} · {v.step} ·{" "}
                          {v.lead ? "Lead" : "Participant"}
                        </summary>
                        <p>{new Date(v.at * 1000).toLocaleString()}</p>
                        <RecordFields data={v.data} />
                        {v.step === "Experiment" && (
                          <p>
                            Change ·{" "}
                            {Number(v.data["Observed value"]) -
                              Number(v.data.Baseline)}
                          </p>
                        )}
                      </details>
                    ))}
                    <p>
                      {p.consent ? "Credit consent on file" : "Private record"}{" "}
                      · Revision {p.version}
                    </p>
                    <div className="ways">
                      <Link to="?view=Learn" state={{ project: p.id }}>
                        Methods for this project
                      </Link>
                      <Link to={lab ? "?view=Projects" : "?view=Lab"}>
                        {lab ? "Project actions" : "Private Lab"}
                      </Link>
                    </div>
                    <div className="tabs">
                      {available.map((a) => (
                        <button
                          key={a}
                          disabled={busy}
                          aria-pressed={open === p.id + a}
                          onClick={() =>
                            pick(open === p.id + a ? "" : p.id + a)
                          }
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                    {available
                      .filter((a) => open === p.id + a)
                      .map((step) => (
                        <Form
                          key={step + p.version}
                          step={step}
                          busy={busy}
                          submit={(data) =>
                            save({ step, id: p.id, version: p.version, data })
                          }
                        />
                      ))}
                    {available.some((a) => open === p.id + a) && (
                      <p role="alert">{message}</p>
                    )}
                  </article>
                );
              })}
            </>
          )}
        </>
      )}
    </div>
  );
}
