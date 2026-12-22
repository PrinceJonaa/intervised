import { Content } from "./Content";
import { Commerce } from "./Commerce";
import { Operations } from "./Operations";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router";
import { Assignments } from "./Assignments";
import { Editorial } from "./Editorial";
import { Workspace } from "./Workspace";
import { Reviewer } from "../Reviewer";
import { Clips } from "./Clips";
import { PhotoDrafts } from "./PhotoDrafts";

type RecordKey = { id: string; version: number };
type Dashboard = {
  people: (RecordKey & { active: number; label: string | null })[];
  projects: (RecordKey & {
    title: string;
    member: string;
    details: string;
    phase: string;
  })[];
  messages: (RecordKey & {
    name: string;
    service: string;
    status: string;
    received_at: string;
  })[];
  events: {
    target: string;
    operation: string;
    actor: string;
    value: string;
    version: number;
    recorded: number;
  }[];
  stats: { ready: number; photos: number; samples: number };
  storage: boolean;
};
type Detail = {
  email: string;
  details: string;
  schedule: string;
  budget: string;
  timing: string;
};
async function request(operation: string, fields: object = {}) {
  const res = await fetch("/api/session", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action: "owner", operation }),
  });
  if (!res.ok)
    throw Error(
      res.status === 409
        ? "Record changed or name already used. Refresh before retrying."
        : "Owner access unavailable. Refresh or sign in again.",
    );
  return res.json();
}
const tabs = [
  "Overview",
  "Operations",
  "Inbox",
  "Commerce",
  "Projects",
  "People",
  "Assignments",
  "Media",
  "Academy",
  "Activity",
  "My workspace",
];
export default function Owner({
  editor,
  reviewer,
}: {
  editor: boolean;
  reviewer: boolean;
}) {
  const [tab, setTab] = useState("Overview"),
    [data, set] = useState<Dashboard>(),
    [query, search] = useState(""),
    [busy, wait] = useState(true),
    [note, say] = useState(""),
    [detail, read] = useState<{ id: string; body: Detail }>();
  const draft = useRef({ body: "", id: "" });
  useEffect(() => {
    let mounted = true;
    request("load")
      .then((result) => {
        if (mounted) set(result);
      })
      .catch((e) => {
        if (mounted) say(e.message);
      })
      .finally(() => {
        if (mounted) wait(false);
      });
    return () => {
      mounted = false;
    };
  }, []);
  function go(name: string) {
    setTab(name);
    search("");
    read(undefined);
    say("");
  }
  async function run(
    op: string,
    fields: Record<string, unknown> = {},
    form?: HTMLFormElement,
  ) {
    if (busy) return;
    wait(true);
    say("");
    try {
      const result = await request(op, fields);
      if (op === "readInquiry") {
        read({ id: String(fields.id), body: result });
        return;
      }
      set(result);
      read(undefined);
      form?.reset();
      if (op === "project") {
        draft.current = { body: "", id: "" };
        search("");
      }
      say(op === "load" ? "Dashboard refreshed." : "Saved.");
    } catch (e) {
      set(undefined);
      read(undefined);
      say(e instanceof Error ? e.message : "Refresh and retry.");
    } finally {
      wait(false);
    }
  }
  const team = data?.people.filter((p) => p.active && p.label) ?? [];
  const label = (id: string) => team.find((p) => p.id === id)?.label || id;
  const matches = (...values: string[]) =>
    values.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const navigation = tabs.filter((t) => t !== "Academy" || reviewer);
  function change(
    key: RecordKey,
    op: string,
    current: string,
    values: string[],
  ) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(op, {
            id: key.id,
            version: key.version,
            value: new FormData(e.currentTarget).get("value"),
          });
        }}
      >
        <label>
          Update status
          <select name="value" defaultValue={current}>
            {values.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button disabled={busy} className="button">
          Save status
        </button>
      </form>
    );
  }
  return (
    <section className="owner-hub">
      <div className="private-desk-intro"><h2>Studio command center</h2><p>Coordinate commitments, people, inquiries and delivery from one place.</p></div>
      <Link className="text-link" to="/academy/workspace?view=Projects">
        Academy project desk
      </Link>
      <div className="tabs owner-desk-tabs" aria-label="Owner operations">
        {navigation.map((t) => (
          <button
            key={t}
            disabled={busy}
            aria-pressed={tab === t}
            onClick={() => go(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <button className="text-link" disabled={busy} onClick={() => run("load")}>
        Refresh dashboard
      </button>
      <p role="status">{busy ? "Loading…" : note}</p>
      {!data && !busy && <div className="private-empty"><h3>Dashboard unavailable</h3><p>Refresh to recover the latest verified studio records.</p><button className="button secondary" onClick={() => run("load")}>Retry dashboard</button></div>}
      {data && (
        <>
          {["Inbox", "Projects", "People", "Activity"].includes(tab) && (
            <label>
              Search {tab.toLowerCase()}
              <input
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          )}
          {tab === "Overview" && (
            <>
              <h3>Needs attention</h3>
              <div className="owner-grid">
                {[
                  [
                    "New inquiries",
                    data.messages.filter((i) => i.status === "new").length,
                    "Inbox",
                  ],
                  [
                    "Projects awaiting review",
                    data.projects.filter((i) => i.phase === "Awaiting review")
                      .length,
                    "Projects",
                  ],
                  ["Tasks ready for review", data.stats.ready, "Assignments"],
                  ["Team members", team.length, "People"],
                  ...(editor
                    ? [["Photos awaiting review", data.stats.photos, "Media"]]
                    : []),
                  ...(reviewer
                    ? [["Academy submissions", data.stats.samples, "Academy"]]
                    : []),
                ].map(([title, count, to]) => (
                  <button
                    key={title}
                    disabled={busy}
                    onClick={() => go(String(to))}
                  >
                    <strong>{count}</strong>
                    {title}
                  </button>
                ))}
              </div>
              <h3>Quick actions</h3>
              <div className="tabs">
                {["Projects", "People", "Assignments", "Media"].map((t, i) => (
                  <button key={t} onClick={() => go(t)} disabled={busy}>
                    {
                      [
                        "Create project",
                        "Manage team",
                        "Assign work",
                        "Upload media",
                      ][i]
                    }
                  </button>
                ))}
              </div>
              <div className="rule">
                <h3>Studio services</h3>
                <p>
                  Database connected · Media storage{" "}
                  {data.storage ? "configured" : "unavailable"}
                </p>
                <button className="button" onClick={() => go("Commerce")}>
                  Quotes and billing
                </button>
                <div className="ways">
                  <Link to="/catalog">Catalog</Link>
                  <Link to="/lab">Lab</Link>
                  <Link to="/systems">Systems</Link>
                </div>
              </div>
            </>
          )}
          {tab === "Operations" && <Operations />}
          {tab === "Commerce" && (
            <Commerce messages={data.messages} projects={data.projects} />
          )}
          {tab === "Inbox" && (
            <>
              <h3>Studio inquiries</h3>
              <p>Updating a status does not send a reply.</p>
              {data.messages
                .filter((i) => matches(i.name, i.service, i.status, i.id))
                .map((i) => (
                  <details key={i.id + i.version} className="rule">
                    <summary>
                      {i.name} · {i.service} · {i.status}
                    </summary>
                    <p>
                      {i.id} · {new Date(i.received_at).toLocaleDateString()}
                    </p>
                    {detail?.id === i.id ? (
                      <div style={{ whiteSpace: "pre-wrap" }}>
                        {[
                          detail.body.email,
                          detail.body.details,
                          detail.body.schedule,
                          detail.body.budget,
                          detail.body.timing,
                        ]
                          .filter(Boolean)
                          .join("\n")}
                      </div>
                    ) : (
                      <button
                        disabled={busy}
                        className="button"
                        onClick={() => run("readInquiry", { id: i.id })}
                      >
                        Read inquiry
                      </button>
                    )}
                    {change(i, "inquiry", i.status, [
                      "new",
                      "reviewing",
                      "replied",
                      "closed",
                    ])}
                  </details>
                ))}
            </>
          )}
          {tab === "People" && (
            <>
              <h3>Team directory</h3>
              <p>
                Adding someone lets you assign them projects and tasks. Removing
                them keeps existing work and their membership.
              </p>
              {data.people
                .filter((p) => matches(p.id, p.label || ""))
                .map((p) => (
                  <article className="rule" key={p.id + p.version}>
                    <h4>{p.label || p.id}</h4>
                    {p.label && <p>{p.id}</p>}
                    {!p.active && <p>Inactive</p>}
                    {p.label ? (
                      <details>
                        <summary>Remove from my team</summary>
                        <button
                          className="button"
                          disabled={busy}
                          onClick={() =>
                            run("teamAccess", {
                              id: p.id,
                              version: p.version,
                              value: false,
                            })
                          }
                        >
                          Confirm removal
                        </button>
                      </details>
                    ) : (
                      !!p.active && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void run("teamAccess", {
                              id: p.id,
                              version: p.version,
                              value: true,
                              label: new FormData(e.currentTarget).get("label"),
                            });
                          }}
                        >
                          <label>
                            Team display name
                            <input name="label" required maxLength={120} />
                          </label>
                          <button className="button" disabled={busy}>
                            Add to my team
                          </button>
                        </form>
                      )
                    )}
                  </article>
                ))}
            </>
          )}
          {tab === "Projects" && (
            <>
              <h3>Create project</h3>
              {team.length ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fields = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    const body = JSON.stringify(fields);
                    if (draft.current.body !== body)
                      draft.current = { body, id: crypto.randomUUID() };
                    void run(
                      "project",
                      { ...fields, id: draft.current.id, version: 0 },
                      e.currentTarget,
                    );
                  }}
                >
                  <label>
                    Project lead
                    <select name="label" required defaultValue="">
                      <option disabled value="">
                        Select member
                      </option>
                      {team.map((p) => (
                        <option key={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Project title
                    <input name="title" required maxLength={120} />
                  </label>
                  <label>
                    Scope and deliverables
                    <textarea name="details" required maxLength={2000} />
                  </label>
                  <button disabled={busy} className="button">
                    Save project
                  </button>
                </form>
              ) : (
                <button className="button" onClick={() => go("People")}>
                  Add a team member first
                </button>
              )}
              <h3>Project directory</h3>
              {data.projects
                .filter((p) => matches(p.title, p.phase, label(p.member)))
                .map((p) => (
                  <details key={p.id + p.version} className="rule">
                    <summary>
                      {p.title} · {p.phase}
                    </summary>
                    <p>
                      {label(p.member)} · {p.details}
                    </p>
                    {change(p, "phase", p.phase, [
                      "Active",
                      "Awaiting review",
                      "Delivered",
                      "Archived",
                    ])}
                  </details>
                ))}
            </>
          )}
          {tab === "Assignments" &&
            (team.length ? (
              <Assignments />
            ) : (
              <button className="button" onClick={() => go("People")}>
                Add a team member first
              </button>
            ))}
          {tab === "Media" && (
            <>
              {editor && <Editorial />}
              <Content />
              <h3>My uploads</h3>
              <Clips />
              <PhotoDrafts />
            </>
          )}
          {tab === "Academy" && reviewer && <Reviewer embedded />}
          {tab === "My workspace" && <Workspace />}
          {tab === "Activity" && (
            <>
              <h3>Recent owner changes</h3>
              {data.events
                .filter((e) => matches(e.target, e.operation, e.value, e.actor))
                .map((e) => (
                  <article className="rule" key={e.target + ":" + e.version}>
                    <strong>
                      {e.operation} · {e.value}
                    </strong>
                    <p>
                      {data.projects.find((p) => p.id === e.target)?.title ||
                        e.target}
                    </p>
                    <small>
                      {e.actor} · {new Date(e.recorded * 1000).toLocaleString()}
                    </small>
                  </article>
                ))}
            </>
          )}
          {["Inbox", "Projects", "People", "Activity"].includes(tab) && (
            <p className="owner-empty">No matching records.</p>
          )}
        </>
      )}
    </section>
  );
}
