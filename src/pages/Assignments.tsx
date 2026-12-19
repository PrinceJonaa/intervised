import { useState, useRef } from "react";
type Team = {
  people: { label: string }[];
  tasks: {
    id: string;
    label: string;
    title: string;
    details: string;
    progress: string;
  }[];
};
export function Assignments() {
  const [team, setTeam] = useState<Team>(),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [filter, select] = useState("");
  const last = useRef({ body: "", id: "" });
  async function run(form?: HTMLFormElement) {
    wait(true);
    say("");
    const fields = form ? Object.fromEntries(new FormData(form)) : {};
    const body = JSON.stringify(fields);
    if (form && last.current.body !== body)
      last.current = { body, id: crypto.randomUUID() };
    try {
      const r = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(
          form
            ? { action: "assign", ...fields, id: last.current.id }
            : { action: "team" },
        ),
      });
      if (r.status === 403) setTeam(undefined);
      if (!r.ok) throw Error();
      const data = await r.json();
      setTeam(data);
      if (form) {
        form.reset();
        select("");
        last.current = { body: "", id: "" };
      }
      say(form ? "Assignment saved." : "Queue updated.");
    } catch {
      say("Couldn’t confirm the request. Refresh the queue before retrying.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="rule" style={{ overflowWrap: "anywhere" }}>
      <h2>Team assignments</h2>
      <button className="button" disabled={busy} onClick={() => run()}>
        {team ? "Refresh queue" : "Manage assignments"}
      </button>
      <p role="status">{message}</p>
      {team && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(e.currentTarget);
            }}
          >
            <label>
              Assign to
              <select required name="label" defaultValue="">
                <option value="" disabled>
                  Select member
                </option>
                {team.people.map((p) => (
                  <option key={p.label}>{p.label}</option>
                ))}
              </select>
            </label>
            <label>
              Task title
              <input name="title" required maxLength={120} />
            </label>
            <label>
              Deliverable and acceptance criteria
              <textarea name="details" required maxLength={2000} rows={4} />
            </label>
            <button className="button" disabled={busy}>
              Create assignment
            </button>
          </form>
          <h3>Progress</h3>
          <label>
            Filter assignments
            <input
              type="search"
              value={filter}
              onChange={(e) => select(e.target.value)}
              placeholder="Member, task or status"
            />
          </label>
          {team.tasks
            .filter((t) =>
              [t.title, t.label, t.progress]
                .join(" ")
                .toLowerCase()
                .includes(filter.trim().toLowerCase()),
            )
            .map((t) => (
              <details key={t.id} className="rule">
                <summary>
                  {t.label} · {t.title} · {t.progress}
                </summary>
                <p>{t.details}</p>
              </details>
            ))}
          {!team.tasks.length && <p>No assignments yet.</p>}
        </>
      )}
    </section>
  );
}
