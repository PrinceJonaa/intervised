import { useState } from "react";
import type { Bill, Deal } from "../commercial";
const money = (v: number) => "$" + (v / 100).toFixed(2);
type Agreement = Omit<Deal, "cancelled" | "bills"> & {
  projectStatus?: string;
  canRestore: boolean;
  accepted: boolean;
  delivered: boolean;
  cancelled: boolean;
  net: number;
  bills: (Bill & { paid: boolean })[];
};
export default function Client() {
  const [items, set] = useState<Agreement[]>([]),
    [note, say] = useState(""),
    [busy, wait] = useState(false);
  async function load(d?: Agreement, evidence?: string, reply = false) {
    wait(true);
    set([]);
    say("Checking access…");
    try {
      const r = await fetch("/api/session", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          d
            ? {
                action: reply ? "reply" : evidence ? "restore" : "sign",
                evidence,
                receipt: d.receipt,
                version: d.version,
                confirm: "accept",
              }
            : { action: "agreements" },
        ),
      });
      if (!r.ok) throw Error();
      const { agreements } = await r.json();
      set(agreements);
      say(
        agreements.length
          ? d
            ? evidence
              ? reply
                ? "Review recorded."
                : "Restore evidence recorded."
              : "Acceptance recorded."
            : ""
          : "No shared agreements.",
      );
    } catch {
      say("Access or terms changed. Refresh before continuing.");
    } finally {
      wait(false);
    }
  }
  return (
    <section style={{ overflowWrap: "anywhere" }}>
      <div className="private-desk-intro"><h2>Client workspace</h2><p>Review shared agreements, delivery updates, files and handoff evidence.</p><p className="fine">Payments and agreement acceptance are currently in sandbox mode.</p></div>
      <button className="button" disabled={busy} onClick={() => load()}>
        Refresh my agreements
      </button>
      <p role="status">{note}</p>
      {!busy && !items.length && <div className="private-empty"><h3>{note || "Open your agreements"}</h3><p>Refresh to retrieve agreements shared with your verified account.</p></div>}
      {items.map((d) => (
        <article key={d.receipt} className="rule">
          <small>
            {d.receipt} · Revision {d.revision} · Sandbox
          </small>
          <h3>{d.scope}</h3>
          <p>
            Total {money(d.total)} · Deposit {money(d.deposit)} · Net paid{" "}
            {money(d.net)}
          </p>
          {!!d.allowance && (
            <p>
              {d.used} of {d.allowance} units used {d.ended ? "· Ended" : ""}
            </p>
          )}
          {d.changes?.map((c, i) => (
            <p key={i}>
              {c.kind} · {c.scope} · {money(c.amount)}
            </p>
          ))}
          <h4>Cancellation and refund terms</h4>
          <p style={{ whiteSpace: "pre-wrap" }}>{d.terms}</p>
          {d.cancelled ? (
            <p>Cancelled</p>
          ) : d.accepted ? (
            <p>
              Accepted ·{" "}
              {d.projectStatus ??
                (d.delivered
                  ? "Delivery recorded"
                  : d.start
                    ? "Booked for " + new Date(d.start).toLocaleString()
                    : "Awaiting scheduling")}
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void load(d);
              }}
            >
              <label>
                <input type="checkbox" required /> I accept this scope, price
                and terms for revision {d.revision}.
              </label>
              <button className="button">Accept test agreement</button>
            </form>
          )}
          {d.thread?.map((x) => (
            <section key={x.version}>
              <p>
                {x.by} · v{x.version} · {x.note}
              </p>
              {x.file && (
                <button
                  className="button"
                  onClick={async () => {
                    try {
                      const r = await fetch("/api/session", {
                        method: "POST",
                        cache: "no-store",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "file",
                          item: x.version,
                          receipt: d.receipt,
                        }),
                      });
                      if (
                        !r.ok ||
                        r.headers.get("Content-Disposition") !== "attachment"
                      )
                        throw Error();
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(await r.blob());
                      a.download = "Intervised-v" + x.version;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
                    } catch {
                      say("File unavailable. Refresh access.");
                    }
                  }}
                >
                  Download {x.file.title}
                </button>
              )}
            </section>
          ))}
          {d.accepted && !d.cancelled && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void load(
                  d,
                  String(new FormData(e.currentTarget).get("note")),
                  true,
                );
              }}
            >
              <label>
                Message or version review
                <textarea required name="note" maxLength={1200} />
              </label>
              <button className="button">Send to studio</button>
            </form>
          )}
          {d.handoff && (
            <section>
              <h4>Handoff</h4>
              <p>{d.handoff.artifacts}</p>
              <p>{d.handoff.rights}</p>
              <p>{d.handoff.instructions}</p>
              {d.handoff.restore ? (
                <p>Reported restore · {d.handoff.restore}</p>
              ) : (
                d.canRestore &&
                !d.cancelled && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void load(
                        d,
                        String(new FormData(e.currentTarget).get("evidence")),
                      );
                    }}
                  >
                    <label>
                      Isolated restore, operation performed and evidence
                      <textarea name="evidence" required minLength={12} />
                    </label>
                    <button className="button">Record restore test</button>
                  </form>
                )
              )}
            </section>
          )}
          {d.bills.map((b) => (
            <p key={b.number}>
              {money(b.amount)} · {b.paid ? "Paid" : "Due " + b.due} · Refunded{" "}
              {money(b.refund)}{" "}
              {b.url && (
                <a
                  className="text-link"
                  href={b.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  Square test checkout
                </a>
              )}{" "}
              {b.receiptUrl && (
                <a
                  className="text-link"
                  href={b.receiptUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  View receipt
                </a>
              )}
            </p>
          ))}
        </article>
      ))}
    </section>
  );
}
