import { useState } from "react";
import { Back, Kicker } from "./ui";
type Item = {
  receipt: string;
  details: string;
  version: number;
  decision: string | null;
  reasoning: string | null;
};
async function request(data: object) {
  const res = await fetch("/api/reviews", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (res.status === 409)
    throw Error("Another review was saved. Reload the queue.");
  if (!res.ok || !res.headers.get("content-type")?.includes("application/json"))
    throw Error("Review access is unavailable. Check your studio session.");
  return res.json();
}
export function Reviewer({ embedded = false }: { embedded?: boolean } = {}) {
  const [items, setItems] = useState<Item[]>([]),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function load(decision?: object) {
    setBusy(true);
    setMessage("");
    let saved = false;
    try {
      if (decision) {
        await request(decision);
        saved = true;
      }
      const data = await request({ action: "list" });
      setItems(data.items);
      setMessage(
        (saved ? "Decision recorded. " : "") +
          data.items.length +
          " samples shown.",
      );
    } catch (e) {
      setItems([]);
      setMessage(
        (saved ? "Decision recorded. " : "") +
          (e instanceof Error ? e.message : "Unable to load reviews."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={embedded ? "" : "wrap page"}>
      {!embedded && <Back to="/account">Account</Back>}
      <Kicker>Academy</Kicker>
      {embedded ? <h2>Work sample reviews</h2> : <h1>Work sample reviews</h1>}
      <p>
        Review up to 50 samples, pending first. Decisions stay private.
        Recording a revision does not send a message.
      </p>
      <button className="button" disabled={busy} onClick={() => load()}>
        Load review queue
      </button>
      <p role="status">{message}</p>
      {items.map((item) => (
        <details
          key={item.receipt + item.version}
          className="panel"
          style={{ overflowWrap: "anywhere" }}
        >
          <summary>
            {item.receipt} · {item.decision ?? "Pending"}
          </summary>
          <p style={{ whiteSpace: "pre-wrap" }}>{item.details}</p>
          {item.reasoning && <p>Last review · {item.reasoning}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              void load({
                action: "decide",
                receipt: item.receipt,
                version: item.version,
                decision: form.get("decision"),
                reasoning: form.get("reasoning"),
              });
            }}
          >
            <label>
              Decision
              <select name="decision" required defaultValue="">
                <option value="" disabled>
                  Choose a decision
                </option>
                <option value="revision">Needs revision</option>
                <option value="recognized">
                  Recognize this specific skill
                </option>
              </select>
            </label>
            <label>
              What did you verify or what needs work?
              <textarea
                required
                minLength={10}
                maxLength={1000}
                name="reasoning"
              />
            </label>
            <button className="button" disabled={busy}>
              Save private review
            </button>
          </form>
        </details>
      ))}
    </div>
  );
}
