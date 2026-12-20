import { useState } from "react";
type Row = {
  released?: number;
  id: string;
  title: string;
  alt: string;
  decision: string;
  version: number;
  score: number | null;
  position: number | null;
  placement: string | null;
  evidence: string | null;
};
type Event = Pick<Row, "version" | "decision" | "score" | "evidence"> & {
  recorded: number;
};
export function Editorial() {
  const [publishing, enable] = useState(false);
  const [rows, set] = useState<Row[]>([]),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [filter, select] = useState("all"),
    [search, find] = useState(""),
    [image, show] = useState({ id: "", src: "" }),
    [history, log] = useState<{ id: string; events: Event[] }>({
      id: "",
      events: [],
    });
  async function send(action: string, row?: Row, form?: HTMLFormElement) {
    wait(true);
    say("");
    try {
      const data = form ? new FormData(form) : null;
      const r = await fetch("/api/media", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          id: row?.id,
          version: row?.version,
          score: Number(data?.get("score")),
          position: Number(data?.get("position")),
          placement: data?.get("placement"),
          evidence: data?.get("evidence"),
          rights: data?.has("rights"),
          consent: data?.has("consent"),
          unique: data?.has("unique"),
          original: data?.has("original"),
        }),
      });
      if (!r.ok) {
        if (r.status !== 400) {
          set([]);
          show({ id: "", src: "" });
          log({ id: "", events: [] });
        }
        throw Error((await r.json()).error);
      }
      if (action === "inspect" && row) {
        const reader = new FileReader(),
          blob = await r.blob();
        const src = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        show({ id: row.id, src });
        return;
      }
      const result = await r.json();
      if (action === "history" && row) {
        log({ id: row.id, events: result.events });
        return;
      }
      set(result.items);
      enable(result.publishing === true);
      show({ id: "", src: "" });
      log({ id: "", events: [] });
      say(
        action === "queue"
          ? result.items.length + " review requests."
          : action === "release"
            ? "Preview published to test gallery."
            : "Decision saved privately.",
      );
    } catch (e) {
      say(e instanceof Error ? e.message : "Refresh the queue.");
    } finally {
      wait(false);
    }
  }
  const visible = rows.filter(
    (r) =>
      (filter === "all" || r.decision === filter) &&
      r.title.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section className="rule" style={{ overflowWrap: "anywhere" }}>
      <h2>Portfolio review</h2>
      <p>Staging is private. Scores guide review. No minimum score applies.</p>
      <button className="button" disabled={busy} onClick={() => send("queue")}>
        Load photo queue
      </button>
      <p role="status">{message}</p>
      {rows.length > 0 && (
        <>
          <label>
            Search titles
            <input
              type="search"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <label>
            Review status
            <select value={filter} onChange={(e) => select(e.target.value)}>
              {["all", "pending", "hold", "approved", "staged", "rollback"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </label>
          {!visible.length && <p>No matching photos.</p>}
          {visible.map((row) => (
            <article className="rule" key={row.id + row.version}>
              <h3>{row.title}</h3>
              <p>
                {row.decision} · {row.score ?? "Unscored"}{" "}
                {row.placement && " · " + row.placement + " #" + row.position}
              </p>
              <p>{row.alt}</p>
              <button
                className="button"
                disabled={busy}
                onClick={() => send("inspect", row)}
              >
                View preview
              </button>
              {image.id === row.id && (
                <img className="wide" src={image.src} alt={row.alt} />
              )}
              <p>
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => send("history", row)}
                >
                  Review history
                </button>
              </p>
              {history.id === row.id && (
                <ol>
                  {history.events.map((e) => (
                    <li key={e.version}>
                      {new Date(e.recorded * 1000).toLocaleDateString()} ·{" "}
                      {e.decision} · {e.score} — {e.evidence}
                    </li>
                  ))}
                </ol>
              )}
              {publishing &&
                row.decision === "staged" &&
                (row.released ? (
                  <a
                    className="text-link"
                    href={"/api/releases?image=" + row.id}
                  >
                    View published preview
                  </a>
                ) : (
                  <button
                    className="button"
                    disabled={busy}
                    onClick={() => send("release", row)}
                  >
                    Publish preview to test gallery
                  </button>
                ))}
              {row.decision === "staged" ? (
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => send("rollback", row)}
                >
                  Remove from staging
                </button>
              ) : (
                <>
                  {row.decision === "approved" && (
                    <button
                      className="button"
                      disabled={busy}
                      onClick={() => send("staged", row)}
                    >
                      Stage placement
                    </button>
                  )}
                  {image.id === row.id && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void send(
                          (
                            (e.nativeEvent as SubmitEvent)
                              .submitter as HTMLButtonElement
                          )?.value || "hold",
                          row,
                          e.currentTarget,
                        );
                      }}
                    >
                      <label>
                        Editorial score
                        <input
                          type="number"
                          min="0"
                          max="100"
                          required
                          name="score"
                          defaultValue={row.score ?? ""}
                        />
                      </label>
                      <label>
                        Placement
                        <select
                          name="placement"
                          defaultValue={row.placement ?? "Gallery"}
                        >
                          <option>Gallery</option>
                          <option>Featured work</option>
                        </select>
                      </label>
                      <label>
                        Position
                        <input
                          name="position"
                          type="number"
                          min="1"
                          max="999"
                          required
                          defaultValue={row.position ?? 1}
                        />
                      </label>
                      <label>
                        Review notes and clearance references
                        <textarea
                          name="evidence"
                          minLength={10}
                          maxLength={900}
                          required
                          defaultValue={row.evidence ?? ""}
                        />
                      </label>
                      {[
                        ["original", "Original source checked"],
                        ["rights", "Usage rights verified"],
                        ["consent", "Publication consent verified"],
                        ["unique", "Checked for duplicates"],
                      ].map(([name, label]) => (
                        <label key={name}>
                          <input
                            style={{ width: "auto" }}
                            type="checkbox"
                            name={name}
                          />{" "}
                          {label}
                        </label>
                      ))}
                      <button disabled={busy} value="hold" className="button">
                        Place on hold
                      </button>
                      <button
                        disabled={busy}
                        value="approved"
                        className="button"
                      >
                        Approve for staging
                      </button>
                    </form>
                  )}
                </>
              )}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
