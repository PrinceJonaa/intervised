import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, GitBranch } from "lucide-react";
import { lessons, lessonPath, count, blank, series } from "../learningModel";
import { mark, useLibrary } from "../learningStore";

import { useEntries } from "./Notebook";
const edges = [
  ["api", "wire", "Follow a request from a release page to a database row."],
  ["wire", "square", "Look for the event that confirms a payment."],
  ["square", "plan", "Compare a quoted amount with an order total."],
  ["plan", "Operations", "Check that someone else can reopen a delivery."],
  ["Operations", "flow", "Decide which handoffs are safe to automate."],
  [
    "flow",
    "Systems",
    "Retry a failed step without creating duplicate records.",
  ],
  ["Systems", "booking", "What happens if two people request the same hour?"],
  ["booking", "machine", "Give a calendar assistant only the access it needs."],
  ["machine", "memory", "Compare tool permissions with a signed-in session."],
  ["memory", "wire", "Separate a user’s identity from permission to edit."],
  ["api", "screen", "Show a release on the artist’s homepage."],
  ["screen", "Web", "Test a small screen with a keyboard."],
  ["Web", "frame", "Keep the subject visible when the screen narrows."],
  ["frame", "Visuals", "Turn a three-frame edit into a sequence."],
  ["Visuals", "Audio", "Use a change in the rhythm to motivate a cut."],
  ["Audio", "studio", "Listen to the effect of reducing peaks."],
  ["studio", "Education", "Teach someone how to compare two settings by ear."],
  ["Education", "api", "Explain a request using a new example."],
];
// Append revisions in order. Acknowledgements have their own mask, separate from reading.
const changes = [
  ...["wire", "flow", "machine", "screen", "studio", "frame", "plan"].map(
    (id) => ({
      id,
      label: "New lab",
      text: lessons.find((l) => l.id === id)!.sections.join(" · "),
    }),
  ),
  ...[
    "api",
    "Audio",
    "Visuals",
    "Web",
    "Systems",
    "Operations",
    "Education",
    "square",
    "booking",
    "memory",
  ].map((id) => ({
    id,
    label: "Updated lesson",
    text: "Save a section, a question or evidence of your work from this lesson.",
  })),
];
const title = (id: string) => lessons.find((l) => l.id === id)!.title;
export default function Knowledge({ scope }: { scope: string }) {
  const [filter, set] = useState("All"),
    [focus, select] = useState("api");
  const { library, paused } = useLibrary();
  const { rows, message } = useEntries(scope);
  const nodes = lessons.map(({ id, sections }) => {
    const row = library[id] || blank,
      seen = !!(row.seen | row.read | row.tried);
    const entries = rows.filter((r) => r.payload.lesson === id);
    const projects = entries.filter((r) => r.payload.kind === "Project");
    const latest = changes.map((c) => c.id).lastIndexOf(id);
    const flags = {
      All: true,
      Explored: seen,
      Unexplored: !seen,
      "In progress": seen && count(row.read) < sections.length,
      Practiced: !!row.tried,
      Applied: projects.some((r) => r.payload.proof === "Applied in a project"),
      Updates: latest >= 0 && !((library.releases?.read || 0) & (1 << latest)),
      Saved: entries.length > 0,
      Projects: projects.length > 0,
    };
    return { id, row, entries, flags, sections, latest };
  });
  const list = nodes.filter((n) => n.flags[filter as keyof typeof n.flags]);
  const current = list.find((n) => n.id === focus) || list[0];
  function visit(id: string) {
    set("All");
    select(id);
  }
  return (
    <section className="atlas">
      <h1>Knowledge map</h1>
      <p>
        Pick a topic to see where its ideas travel. Reading, practice and
        project evidence are tracked separately.
      </p>
      <label>
        Filter topics
        <select value={filter} onChange={(e) => set(e.target.value)}>
          {Object.keys(nodes[0].flags).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      {message && <p>{message}</p>}
      {!scope && ["Applied", "Saved", "Projects"].includes(filter) && (
        <Link to="/academy?view=learning">Sign in for personal evidence</Link>
      )}
      <div className="cluster">
        {list.map(({ id }) => (
          <button
            key={id}
            aria-pressed={current.id === id}
            onClick={() => select(id)}
          >
            {title(id)}
          </button>
        ))}
      </div>
      {current ? (
        <>
          <h2>{title(current.id)}</h2>
          <small>
            {count(current.row.read)} of {current.sections.length} read ·{" "}
            {count(current.row.tried)} practiced{" "}
            {series.some((l) => l.id === current.id) && " · Profile required"}
          </small>
          <Link to={lessonPath(current.id, current.row.at)}>
            Open topic <ArrowUpRight aria-hidden="true" />
          </Link>
          {current.entries.length > 0 && (
            <Link to={"/academy?view=notebook&topic=" + current.id}>
              {current.entries.length} saved · View work
            </Link>
          )}
          {changes.map(
            (c, i) =>
              c.id === current.id && (
                <div key={i}>
                  <small>
                    E13 · Revision{" "}
                    {
                      changes.slice(0, i + 1).filter((x) => x.id === c.id)
                        .length
                    }{" "}
                    · {c.label}
                  </small>
                  <p>{c.text}</p>
                  {(library.releases?.read || 0) & (1 << i) ? (
                    <small>Update reviewed</small>
                  ) : (
                    <button
                      disabled={paused}
                      onClick={() => mark("releases", i, "read")}
                    >
                      Mark update reviewed
                    </button>
                  )}
                </div>
              ),
          )}
          <h2>Connected topics</h2>
          {edges
            .filter(([a, b]) => a === current.id || b === current.id)
            .map(([a, b, why]) => {
              const other = current.id === a ? b : a;
              return (
                <div className="branch" key={other}>
                  <button onClick={() => visit(other)}>
                    <GitBranch aria-hidden="true" />
                    {title(other)}
                  </button>
                  <p>{why}</p>
                </div>
              );
            })}
        </>
      ) : (
        <p>No matching topics yet.</p>
      )}
    </section>
  );
}
