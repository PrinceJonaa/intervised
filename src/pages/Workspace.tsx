import { Clips } from "./Clips";
import { PhotoDrafts } from "./PhotoDrafts";
import { useEffect, useState } from "react";
import { Link } from "react-router";
type Item = {
  id: string;
  kind: string;
  title: string;
  details: string;
  progress: string | null;
};
async function load(task?: Item): Promise<Item[]> {
  const response = await fetch("/api/session", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      task
        ? { action: "advance", id: task.id, progress: task.progress }
        : { action: "workspace" },
    ),
  });
  if (!response.ok) throw Error();
  return (await response.json()).items;
}
export function Workspace() {
  const [items, set] = useState<Item[]>([]),
    [tab, select] = useState("Assignments"),
    [busy, wait] = useState(true),
    [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    load()
      .then((rows) => {
        if (active) set(rows);
      })
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function refresh(task?: Item) {
    wait(true);
    fail(false);
    try {
      set(await load(task));
    } catch {
      set([]);
      fail(true);
    } finally {
      wait(false);
    }
  }
  const visible = items.filter((i) => i.kind === tab);
  return (
    <section style={{ overflowWrap: "anywhere" }}>
      <div className="private-desk-intro"><h2>My workspace</h2><p>Find your assigned work, project commitments and evidence of capabilities.</p></div>
      <p>
        <Link className="text-link" to="/academy/workspace">
          Academy projects and private Lab
        </Link>
      </p>
      <div className="tabs" style={{ flexWrap: "wrap" }}>
        {[
          "Assignments",
          "Projects",
          "Tools",
          "Media",
          "Contributions",
          "Capabilities",
        ].map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => select(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {busy ? (
          <p>Updating workspace…</p>
        ) : error ? (
          <div role="status"><p>Couldn’t confirm your workspace. Refresh or sign in again.</p><button className="button secondary" onClick={() => refresh()}>Retry workspace</button></div>
        ) : tab === "Media" ? (
          <>
            <Clips />
            <PhotoDrafts />
          </>
        ) : tab === "Tools" ? (
          <div className="ways">
            <Link to="/academy">Academy exercises</Link>
            <Link to="/systems">Studio tools</Link>
            <Link to="/lab">Explore the Lab</Link>
          </div>
        ) : visible.length ? (
          visible.map((i) => (
            <article className="rule" key={i.id}>
              <h3>{i.title}</h3>
              <p>{i.details}</p>
              {i.progress && (
                <>
                  <p>{i.progress}</p>
                  {i.kind === "Assignments" &&
                    i.progress !== "Ready for review" && (
                      <button className="button" onClick={() => refresh(i)}>
                        {i.progress === "Assigned"
                          ? "Start assignment"
                          : "Mark ready for review"}
                      </button>
                    )}
                </>
              )}
            </article>
          ))
        ) : (
          <div className="private-empty"><h3>No {tab.toLowerCase()} yet</h3><p>{tab === "Assignments" ? "Assigned work will appear here when your studio lead shares it." : tab === "Projects" ? "Projects appear when you are assigned as a lead." : "Recorded evidence will appear here when available."}</p></div>
        )}
      </div>
      <p>
        <button className="button" disabled={busy} onClick={() => refresh()}>
          Refresh workspace
        </button>
      </p>
    </section>
  );
}
