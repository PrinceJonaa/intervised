import { hasPictogram, editorialHint } from "../editorialText";
import { useState } from "react";
type RecordRow = {
  slug: string;
  kind: string;
  title: string;
  body: string;
  version: number;
  operation: string;
  live: number | null;
};
export function Content() {
  const [items, set] = useState<RecordRow[]>([]),
    [row, select] = useState<RecordRow>(),
    [enabled, allow] = useState(false),
    [busy, wait] = useState(false),
    [note, say] = useState(""),
    [search, find] = useState("");
  async function send(step: string, data: object = {}) {
    if (Object.values(data).some(hasPictogram)) {
      say(editorialHint);
      return;
    }
    wait(true);
    try {
      const r = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          action: "owner",
          operation: "content",
          step,
          slug: row?.slug,
          version: row?.version ?? 0,
          ...data,
        }),
      });
      if (!r.ok) throw Error();
      const result = await r.json();
      set(result.items);
      allow(result.enabled);
      select(
        result.items.find(
          (x: RecordRow) => x.slug === ("slug" in data ? data.slug : row?.slug),
        ),
      );
      say(
        step === "draft"
          ? "Private draft saved."
          : step === "publish"
            ? "Published to the test journal."
            : step === "rollback"
              ? "Previous release restored."
              : "Drafts loaded.",
      );
    } catch {
      select(undefined);
      set([]);
      say("Refresh drafts and check access or version.");
    } finally {
      wait(false);
    }
  }
  return (
    <details className="rule" style={{ overflowWrap: "anywhere" }}>
      <summary>Studio publishing</summary>
      <fieldset style={{ minWidth: 0, border: 0, padding: 0 }} disabled={busy}>
        <button className="button" onClick={() => send("list")}>
          Refresh drafts
        </button>
        <p role="status">{note}</p>
        <label>
          Search content
          <input value={search} onChange={(e) => find(e.target.value)} />
        </label>
        <div className="tabs">
          <button onClick={() => select(undefined)}>New draft</button>
          {items
            .filter((x) =>
              (x.kind + x.title).toLowerCase().includes(search.toLowerCase()),
            )
            .map((x) => (
              <button key={x.slug} onClick={() => select(x)}>
                {x.title} · v{x.version}
              </button>
            ))}
        </div>
        <form
          key={row?.slug + ":" + row?.version}
          onSubmit={(e) => {
            e.preventDefault();
            void send(
              "draft",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
          }}
        >
          <label>
            Content ID
            <input
              name="slug"
              defaultValue={row?.slug}
              readOnly={!!row}
              required
              pattern="[a-z0-9\-]+"
              maxLength={70}
            />
          </label>
          <label>
            Type
            <select name="kind" defaultValue={row?.kind ?? "Post"}>
              {[
                "Photo",
                "Beat",
                "Release",
                "Video",
                "Product",
                "Service",
                "Case study",
                "Post",
                "Research",
                "Project",
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input
              required
              name="title"
              defaultValue={row?.title}
              maxLength={150}
            />
          </label>
          <label>
            Public description
            <textarea
              name="body"
              required
              maxLength={6000}
              defaultValue={row?.body}
            />
          </label>
          <button className="button">Save private draft</button>
        </form>
        {row && (
          <article className="rule">
            <small>
              Saved preview · v{row.version} ·{" "}
              {row.live ? "Live v" + row.live : "Private"}
            </small>
            <h3>{row.title}</h3>
            <p style={{ whiteSpace: "pre-wrap" }}>{row.body}</p>
            {enabled && row.operation === "draft" && (
              <form
                key={row.version}
                onSubmit={(e) => {
                  e.preventDefault();
                  void send("publish", { clearance: "confirmed" });
                }}
              >
                <label>
                  <input required type="checkbox" /> I verified rights and
                  consent for this saved revision.
                </label>
                <button className="button">Publish saved revision</button>
              </form>
            )}
            {!!row.live && (
              <button className="button" onClick={() => send("rollback")}>
                Roll back publication
              </button>
            )}
          </article>
        )}
      </fieldset>
    </details>
  );
}
