import { useState, useEffect } from "react";
import { BookmarkPlus, ExternalLink } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import {
  kinds,
  evidence,
  type Entry,
  type Saved,
  validEntry,
} from "../entries";
import { call, useLibrary } from "../learningStore";
import { lessons, lessonPath } from "../learningModel";
import { labs, allScenes } from "../labs";

const notebook = "/academy?view=notebook";
const signIn = <Link to="/academy?view=learning">Sign in to save work</Link>;
export function Capture({
  lesson,
  section,
  scope,
  setting = 0,
}: {
  lesson: string;
  section: number;
  scope: string;
  setting?: number;
}) {
  const [open, toggle] = useState(false);
  const title =
    lessons.find((l) => l.id === lesson)?.sections[section] ??
    "Lesson section " + (section + 1);
  return (
    <div className="folio">
      <button type="button" aria-expanded={open} onClick={() => toggle(!open)}>
        <BookmarkPlus aria-hidden="true" />
        Save to notebook
      </button>
      {open &&
        (scope ? (
          <Editor
            key={scope + section}
            scope={scope}
            initial={{
              lesson,
              section,
              title,
              kind: labs.some((l) => l.id === lesson) ? "Setting" : "Bookmark",
              setting,
              body: "",
              collection: "",
              proof: evidence[0],
              link: "",
            }}
          />
        ) : (
          signIn
        ))}
    </div>
  );
}
function Editor({
  scope,
  initial,
  saved,
  done,
}: {
  scope: string;
  initial: Entry;
  saved?: Saved;
  done?: () => void;
}) {
  const [draft, set] = useState(initial),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const e = { ...draft, setting: initial.setting };
  const scene = allScenes.find(
    (s) => s.id === e.lesson && s.index === e.section,
  );
  if (msg === "Saved privately")
    return (
      <div role="status">
        {msg} · <Link to={notebook}>Open notebook</Link>
      </div>
    );
  return (
    <form
      onSubmit={async (ev) => {
        ev.preventDefault();
        if (!validEntry(e)) {
          say("Check the title, description and HTTPS link.");
          return;
        }
        wait(true);
        try {
          const r = await call(saved ? "editEntry" : "addEntry", {
            scope,
            entry: e,
            id: saved?.id,
            revision: saved?.revision,
          });
          if (r.conflict)
            say(
              saved
                ? "Changed elsewhere. Refresh before editing."
                : "Notebook full. Remove an entry to continue.",
            );
          else {
            say("Saved privately");
            done?.();
          }
        } catch {
          say("Could not save. Your draft is still here.");
        } finally {
          wait(false);
        }
      }}
    >
      <label>
        Save as
        <select
          value={e.kind}
          onChange={(ev) =>
            set({ ...e, kind: ev.target.value as Entry["kind"] })
          }
        >
          {kinds
            .filter((k) => k !== "Setting" || scene)
            .map((k) => (
              <option key={k}>{k}</option>
            ))}
        </select>
      </label>
      {scene && (
        <small>
          Setting · {scene.info[2 + e.setting]} · Audio files stay on this
          device.
        </small>
      )}
      <label>
        Title
        <input
          value={e.title}
          onChange={(ev) => set({ ...e, title: ev.target.value })}
          required
          maxLength={100}
        />
      </label>
      <label>
        Collection
        <input
          value={e.collection}
          onChange={(ev) => set({ ...e, collection: ev.target.value })}
          maxLength={60}
        />
      </label>
      {e.kind === "Project" && (
        <label>
          Evidence
          <select
            value={e.proof}
            onChange={(ev) =>
              set({ ...e, proof: ev.target.value as Entry["proof"] })
            }
          >
            {evidence.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        {e.kind === "Highlight"
          ? "Paste a passage"
          : e.kind === "Project"
            ? "What did you make or demonstrate? Describe the result and any help you used."
            : e.kind === "Question"
              ? "What’s still unclear?"
              : "Notes"}
        <textarea
          maxLength={1500}
          required={!["Setting", "Bookmark", "Revisit"].includes(e.kind)}
          value={e.body}
          onChange={(ev) => set({ ...e, body: ev.target.value })}
        />
      </label>
      <label>
        Optional HTTPS proof or reference
        <input
          type="url"
          maxLength={512}
          value={e.link}
          onChange={(ev) => set({ ...e, link: ev.target.value })}
        />
      </label>
      <small>
        Keep secrets and client details out.{" "}
        {saved?.share && "Saving revokes the shared link."}
      </small>
      <button disabled={busy}>Save privately</button>
      <span role="status">{msg}</span>
    </form>
  );
}

type Project = Pick<Entry, "title" | "proof" | "body" | "link">;
function Work({ p }: { p: Project }) {
  return (
    <>
      <h3>{p.title}</h3>
      <small>{p.proof} · Self-reported</small>
      <p>{p.body}</p>
      {p.link && (
        <a href={p.link} target="_blank" rel="noopener noreferrer nofollow ugc">
          External work · {new URL(p.link).hostname}
          <ExternalLink aria-hidden="true" />
        </a>
      )}
    </>
  );
}
export function PublicProject({ token }: { token: string }) {
  const [p, set] = useState<Project | null>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    let live = true;
    call("sharedProject", { token })
      .then((r) => {
        if (live && r.project) set(r.project);
        else if (live) fail(true);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [token]);
  return (
    <div className="folio">
      <h1>Shared project</h1>
      {p ? (
        <Work p={p} />
      ) : failed ? (
        "Project unavailable."
      ) : (
        "Opening project…"
      )}
    </div>
  );
}
function Card({
  row,
  scope,
  reload,
}: {
  row: Saved;
  scope: string;
  reload: () => void;
}) {
  const { payload: e, id, revision, share } = row;
  const [mode, set] = useState(""),
    [msg, say] = useState(""),
    [history, show] = useState<{ entry: Entry; at: number }[]>([]);
  const l = lessons.find((x) => x.id === e.lesson);
  async function action(op: string) {
    try {
      const r = await call(op, { scope, id, revision });
      if (r.conflict) {
        say("Changed elsewhere. Refresh your notebook.");
        return;
      }
      if (op === "entryHistory") {
        show(r.history);
        set("history");
      } else reload();
    } catch {
      say("Could not complete the request. Try again.");
    }
  }
  return (
    <article className="folio">
      <small>
        {e.kind} · {e.collection || "Unfiled"} ·{" "}
        {new Date(row.updated * 1000).toLocaleDateString()}
      </small>
      {e.kind === "Project" ? (
        <Work p={e} />
      ) : (
        <>
          <h3>{e.title}</h3>
          <p>{e.kind === "Highlight" ? <mark>{e.body}</mark> : e.body}</p>
          {e.link && (
            <a href={e.link} rel="noreferrer">
              Reference
            </a>
          )}
        </>
      )}
      <Link to={lessonPath(e.lesson, e.section) + "&setting=" + e.setting}>
        {l?.title ?? "Instructor lesson"} ·{" "}
        {l?.sections[e.section] ?? "Section " + (e.section + 1)}
      </Link>
      <div>
        <button onClick={() => set("edit")}>Edit</button>
        <button onClick={() => action("entryHistory")}>History</button>
        <button onClick={() => set("remove")}>Delete</button>
        {e.kind === "Project" &&
          (share ? (
            <>
              <label>
                Anyone with this link can view
                <input
                  readOnly
                  onFocus={(ev) => ev.target.select()}
                  value={location.origin + "/academy?project=" + share}
                />
              </label>
              <button onClick={() => action("hideEntry")}>Revoke link</button>
            </>
          ) : (
            <button onClick={() => set("share")}>Share project</button>
          ))}
      </div>
      {mode === "edit" && (
        <Editor scope={scope} saved={row} initial={e} done={reload} />
      )}
      {mode === "history" &&
        (history.length
          ? history.map(({ at, entry }, i) => (
              <div key={i}>
                <small>
                  {new Date(at * 1000).toLocaleString()} · {entry.kind} ·{" "}
                  {entry.collection}
                </small>
                {entry.title}
                <p>{entry.body}</p>
                {entry.link}
              </div>
            ))
          : "No earlier edits.")}
      {mode === "remove" && (
        <button onClick={() => action("deleteEntry")}>
          Delete entry and history permanently
        </button>
      )}
      {mode === "share" && (
        <>
          <p>
            Anyone with the link can view the title, evidence type, description
            and external link. Check all four before sharing.
          </p>
          <button onClick={() => action("publishEntry")}>
            Create public link
          </button>
        </>
      )}
      {mode && <button onClick={() => set("")}>Close</button>}
      <span role="status">{msg}</span>
    </article>
  );
}
export function useEntries(scope: string) {
  const [rows, set] = useState<Saved[]>([]),
    [message, say] = useState(""),
    [version, bump] = useState(0);
  useEffect(() => {
    if (!scope) return;
    let live = true;
    call("entries", { scope })
      .then((r) => {
        if (live) {
          if (!Array.isArray(r.entries)) throw Error();
          set(r.entries);
          say("");
        }
      })
      .catch(() => {
        if (live) say("Notebook unavailable. Refresh to try again.");
      });
    return () => {
      live = false;
    };
  }, [scope, version]);
  return { rows, message, reload: () => bump((v) => v + 1) };
}
export function Notebook({ scope }: { scope: string }) {
  const [q] = useSearchParams();
  const [filter, choose] = useState(q.get("kind") || ""),
    [group, select] = useState(""),
    [query, type] = useState("");
  const { rows, message, reload } = useEntries(scope);
  const visible = rows.filter(
    ({ payload: p }) =>
      (!filter || p.kind === filter) &&
      (!group || group === p.collection) &&
      (!q.get("topic") || q.get("topic") === p.lesson) &&
      [p.body, p.title, p.collection]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <section className="folio">
      <h1>{filter === "Project" ? "My portfolio" : "Notebook"}</h1>
      {!scope ? (
        signIn
      ) : (
        <>
          <p>
            Save from any lesson or lab. Add a project to document what you can
            do. Only projects you explicitly share have a public link.
          </p>
          {q.has("topic") && <Link to={notebook}>All topics</Link>}
          <label>
            Show
            <select value={filter} onChange={(e) => choose(e.target.value)}>
              <option value="">All entries</option>
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Collection
            <select value={group} onChange={(e) => select(e.target.value)}>
              <option value="">All collections</option>
              {Array.from(
                new Set(rows.map((r) => r.payload.collection).filter(Boolean)),
              ).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Search notebook
            <input
              type="search"
              value={query}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <button onClick={reload}>Refresh notebook</button>
          {rows.length > 0 && (
            <button
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob(
                    [
                      JSON.stringify(
                        rows.map((r) => r.payload),
                        null,
                        2,
                      ),
                    ],
                    { type: "application/json" },
                  ),
                );
                a.download = "intervised-notebook.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
              }}
            >
              Export current entries
            </button>
          )}
          <p role="status">{message || visible.length + " entries"}</p>
          {visible.map((row) => (
            <Card
              key={row.id + ":" + row.revision}
              row={row}
              scope={scope}
              reload={reload}
            />
          ))}
        </>
      )}
    </section>
  );
}
export function NotebookPage() {
  const { scope } = useLibrary();
  return <Notebook key={scope} scope={scope} />;
}
