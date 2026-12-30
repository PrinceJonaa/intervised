import { prerequisites } from "../commercial";
import { createPortal } from "react-dom";
import { useState, type FormEvent } from "react";
import { balances, categories, totals, type Deal } from "../commercial";
const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n / 100,
  );
type Version = {
  snapshot: Deal;
  version: number;
  action: string;
  recorded: number;
};
type Result = {
  grant?: { client: string; active: number; version: number };
  history: Version[];
  sandbox: boolean;
  live?: boolean;
  reporting: boolean;
};
export function Commerce({
  messages,
  projects,
}: {
  messages: { id: string; name: string; service: string }[];
  projects: { id: string; title: string; phase: string }[];
}) {
  const [id, choose] = useState(""),
    [result, set] = useState<Result>(),
    [busy, wait] = useState(false),
    [note, say] = useState("");
  const d = result?.history[0]?.snapshot,
    t = d && totals(d),
    b = d && balances(d);
  async function run(step: string, fields: object = {}) {
    wait(true);
    say("");
    try {
      const r = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          ...fields,
          action: "owner",
          operation: "commercial",
          grantVersion: result?.grant?.version ?? 0,
          step,
          receipt: id,
          version: d?.version ?? 0,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        if (r.status === 403 || r.status === 409) set(undefined);
        throw Error(data.error);
      }
      set(data);
      say(
        step === "load"
          ? "Record loaded."
          : step === "refreshPayment" ? "Square payment verified."
          : step === "sync"
            ? "Snapshot synced."
            : "Record confirmed.",
      );
    } catch (e) {
      say(e instanceof Error ? e.message : "Refresh before retrying.");
    } finally {
      wait(false);
    }
  }
  function submit(step: string) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const fields = Object.fromEntries(new FormData(e.currentTarget));
      if (step === "book")
        for (const k of ["start", "end"])
          fields[k] = new Date(String(fields[k])).toISOString();
      void run(step, fields);
    };
  }
  return (
    <section>
      <h2>Commercial operations</h2>
      <p>
        USD · Create payment links only for accepted invoices. No messages are sent. Record client decisions
        only after receiving confirmation.
      </p>
      <label>
        Inquiry
        <select
          value={id}
          disabled={busy}
          onChange={(e) => {
            choose(e.target.value);
            set(undefined);
            say("");
          }}
        >
          <option value="">Select inquiry</option>
          {messages.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} · {m.service} · {m.id}
            </option>
          ))}
        </select>
      </label>
      <button
        className="button"
        disabled={busy || !id}
        onClick={() => run("load")}
      >
        Open or refresh
      </button>
      <p role="status">{busy ? "Working…" : note}</p>
      {result && (
        <fieldset
          disabled={busy}
          style={{ minWidth: 0, border: 0, padding: 0 }}
          key={id + "-" + d?.version}
        >
          <p>
            Square {result.live ? "live payments" : result.sandbox ? "sandbox" : "offline"} ·
            Supabase reporting {result.reporting ? "configured" : "offline"}
          </p>
          {d && t && (
            <>
              <button
                className="button"
                type="button"
                onClick={() => window.print()}
              >
                Print quote and statement
              </button>
              {createPortal(
                <section id="commercial-print">
                  <h1>Intervised</h1>
                  <p>Development sample · No payment due</p>
                  <h2>
                    {d.cancelled
                      ? "Cancelled"
                      : d.acceptance
                        ? "Accepted quote"
                        : "Quote"}{" "}
                    · {d.receipt} · Revision {d.revision}
                  </h2>
                  <p>
                    Prepared for{" "}
                    {messages.find((m) => m.id === d.receipt)?.name}
                  </p>
                  <h3>Scope and deliverables</h3>
                  <p>{d.scope}</p>
                  <p>
                    Total {money(d.total)} · Deposit {money(d.deposit)} USD
                  </p>
                  <h3>Cancellation and refunds</h3>
                  <p>{d.terms}</p>
                  {d.start && (
                    <p>
                      Studio booking · {new Date(d.start).toUTCString()} –{" "}
                      {new Date(d.end!).toUTCString()}
                    </p>
                  )}
                  {d.bills.map((b) => (
                    <article key={b.number}>
                      <h3>Invoice {b.number}</h3>
                      <p>
                        {money(b.amount)} USD · Due {b.due}
                      </p>
                      {b.payment && (
                        <p>
                          {b.environment === "production" ? "Live" : "Sandbox"} receipt {b.payment} · Refunds{" "}
                          {money(b.refund)}
                        </p>
                      )}
                    </article>
                  ))}
                </section>,
                document.body,
              )}
              <h3>
                Quote {d.receipt} · Revision {d.revision}
              </h3>
              <p style={{ whiteSpace: "pre-wrap" }}>{d.scope}</p>
              <p>Cancellation and refund terms · {d.terms}</p>
              <p>
                Quote {money(d.total)} · Deposit {money(d.deposit)}
              </p>
              <p>
                {d.cancelled
                  ? "Cancelled · " + d.cancelled
                  : d.acceptance
                    ? "Accepted · " + d.acceptance
                    : "Awaiting acceptance"}
              </p>
              <p>
                Invoiced {money(t.invoiced)} · Outstanding{" "}
                {money(t.outstanding)} · Received {money(t.received)} · Refunded{" "}
                {money(t.refunded)} · Net collected {money(t.net)}
              </p>
              {d.acceptance && !d.cancelled && (
                <details>
                  <summary>Service term and enabling resources</summary>
                  <p>
                    {d.used ?? 0} of {d.allowance ?? 0} units used ·{" "}
                    {d.ended ? "Ended" : "Active"}
                  </p>
                  {d.changes?.map((c) => (
                    <p key={c.approval}>
                      {c.kind} · {c.scope} · {c.units} units · {money(c.amount)}{" "}
                      · {c.approval}
                    </p>
                  ))}
                  {!d.ended && (
                    <form onSubmit={submit("change")}>
                      <label>
                        Term action
                        <select name="kind">
                          <option>Use</option>
                          <option>Extra</option>
                          <option>Renew</option>
                          <option>End</option>
                        </select>
                      </label>
                      <label>
                        Agreed scope and dates
                        <textarea required name="scope" />
                      </label>
                      <label>
                        Units
                        <input name="units" type="number" min="0" />
                      </label>
                      <label>
                        Approved extra or renewal USD
                        <input name="amount" defaultValue="0" />
                      </label>
                      <label>
                        Signed approval or usage reference
                        <input required name="approval" />
                      </label>
                      <button className="button">Record term action</button>
                    </form>
                  )}
                  {d.resources?.map((r) => (
                    <p key={r.reference + r.state}>
                      {r.reference} · {r.state} · {r.dependency} · {r.evidence}
                    </p>
                  ))}
                  {!d.ended && (
                    <form onSubmit={submit("resource")}>
                      <label>
                        Resource reference
                        <input name="reference" required />
                      </label>
                      <label>
                        Capability and missing dependency
                        <input name="dependency" />
                      </label>
                      <label>
                        Resource status
                        <select name="state">
                          <option>Offered</option>
                          <option>Received</option>
                          <option>Used</option>
                        </select>
                      </label>
                      <label>
                        Authorization and evidence
                        <textarea required name="evidence" />
                      </label>
                      <button className="button">Record resource</button>
                    </form>
                  )}
                </details>
              )}
              {d.acceptance && (
                <details>
                  <summary>Project messages and files</summary>
                  {d.thread?.map((x) => (
                    <p key={x.version}>
                      {x.by} · v{x.version} · {x.note} {x.file?.title}
                    </p>
                  ))}
                  {!d.cancelled && (
                    <>
                      <form onSubmit={submit("message")}>
                        <label>
                          Client update
                          <textarea required name="note" />
                        </label>
                        <button className="button">Add update</button>
                      </form>
                      <form onSubmit={submit("shareFile")}>
                        <label>
                          File ID from My uploads
                          <input name="checksum" required />
                        </label>
                        <label>
                          Version notes and agreed license
                          <textarea name="note" required />
                        </label>
                        <button className="button">
                          Share clip with client
                        </button>
                      </form>
                    </>
                  )}
                </details>
              )}
              {d.acceptance && b && (
                <details>
                  <summary>Collections, obligations and proposals</summary>
                  <p>
                    Remaining under terms {money(b.remaining)} · Earned{" "}
                    {b.earned === null ? "unknown" : money(b.earned)} · Direct
                    costs {money(b.cost)} · Reversals {money(b.reversed)}
                  </p>
                  <p>
                    Restricted {money(b.restricted)} · Obligations{" "}
                    {money(b.owed)} · Proposed {money(b.proposed)} · Uncommitted{" "}
                    {money(b.available)}
                  </p>
                  <p>
                    Agreement estimates only. Proposals move no money.
                    Contributions confer no rights or debt.
                  </p>
                  {d.entries?.map((e) => (
                    <p key={e.reference}>
                      {e.category} · {money(e.amount)} · {e.reference} ·{" "}
                      {e.evidence}
                    </p>
                  ))}
                  <form onSubmit={submit("entry")}>
                    <label>
                      Record type
                      <select name="category">
                        {categories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Value in USD
                      <input name="amount" required inputMode="decimal" />
                    </label>
                    <label>
                      Unique reference
                      <input name="reference" required />
                    </label>
                    <label>
                      Parties, terms and evidence
                      <textarea name="evidence" required />
                    </label>
                    <button className="button">Record evidence</button>
                  </form>
                </details>
              )}
              {d.delivery &&
                !d.cancelled &&
                (d.handoff ? (
                  <p>
                    Handoff for {d.handoff.operator} ·{" "}
                    {d.handoff.restore || "Restore unverified"}
                  </p>
                ) : (
                  <details>
                    <summary>Prepare client handoff</summary>
                    <form onSubmit={submit("handoff")}>
                      <label>
                        Agreed artifacts
                        <textarea name="artifacts" required />
                      </label>
                      <label>
                        Ownership and licensing
                        <textarea name="rights" required />
                      </label>
                      <label>
                        Transfer and restore instructions without secrets
                        <textarea name="instructions" required />
                      </label>
                      <label>
                        Alternate operator account
                        <input name="operator" required />
                      </label>
                      <button className="button">
                        Share handoff with client
                      </button>
                    </form>
                  </details>
                ))}
              <details>
                <summary>Client workspace access</summary>
                {result.grant?.active ? (
                  <>
                    <p>Shared with {result.grant.client}</p>
                    <button
                      type="button"
                      className="button"
                      onClick={() =>
                        run("revoke", { client: result.grant?.client })
                      }
                    >
                      Revoke access
                    </button>
                  </>
                ) : (
                  <form onSubmit={submit("grant")}>
                    <label>
                      Verified client account ID
                      <input name="client" required maxLength={200} />
                    </label>
                    <p>
                      Shares the full agreement history, files and future
                      revisions for 30 days. Verify the account first.
                    </p>
                    <button className="button">Share agreement</button>
                  </form>
                )}
              </details>
              {d.start && (
                <p>
                  {projects.find((p) => p.id === d.project)?.title} ·{" "}
                  {new Date(d.start).toLocaleString()} –{" "}
                  {new Date(d.end!).toLocaleString()}
                </p>
              )}
              {d.delivery && <p>Delivery record · {d.delivery}</p>}
              {!d.acceptance && !d.cancelled && (
                <form onSubmit={submit("accept")}>
                  <label>
                    Acceptance evidence for this revision
                    <textarea
                      required
                      name="acceptance"
                      placeholder="Date and signed agreement reference"
                    />
                  </label>
                  <button className="button">Record acceptance</button>
                </form>
              )}
              {d.bills.map((b) => (
                <article key={b.number} className="rule">
                  <h3>Invoice {b.number}</h3>
                  <p>
                    {money(b.amount)} · Due {b.due}
                  </p>
                  {b.payment ? (
                    <>
                      <p>
                        {b.environment === "production" ? "Live" : "Sandbox"} receipt · {b.payment} · {b.paidAt} · Refunds{" "}
                        {money(b.refund)}
                      </p>
                      {b.receiptUrl && (
                        <a
                          className="text-link"
                          href={b.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Square receipt
                        </a>
                      )}
                    </>
                  ) : (
                    !d.cancelled &&
                    (b.closed ? (
                      <p>Checkout closed</p>
                    ) : b.url ? (
                      <a
                        className="text-link"
                        href={b.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {b.environment === "production" ? "Open live Square checkout" : "Sandbox checkout"}
                      </a>
                    ) : (
                      <button
                        className="button"
                        disabled={!result.sandbox && !result.live}
                        onClick={() => run(result.live ? "liveCheckout" : "checkout", { number: b.number })}
                      >
                        {result.live ? "Create live Square link for " + money(b.amount) : result.sandbox ? "Create test checkout" : "Square unavailable"}
                      </button>
                    ))
                  )}
                  {b.linkId && b.url && !b.payment && !d.cancelled && (
                    <button
                      className="button"
                      disabled={!result.sandbox && !result.live}
                      onClick={() => run("closeLink", { number: b.number })}
                    >
                      Close Square link
                    </button>
                  )}
                  {b.order && !b.closed && (result.live || result.sandbox) && (
                    <button type="button" className="button" onClick={() => run("refreshPayment", {number:b.number})}>
                      Check Square payment status
                    </button>
                  )}
                  {b.order && (
                    <form onSubmit={submit("verify")}>
                      <input type="hidden" name="number" value={b.number} />
                      <label>
                        Square payment ID
                        <input
                          required
                          name="payment"
                          defaultValue={b.payment}
                          readOnly={!!b.payment}
                        />
                      </label>
                      <button className="button" disabled={!result.sandbox && !result.live}>
                        Verify payment and refunds
                      </button>
                    </form>
                  )}
                </article>
              ))}
              {d.acceptance && !d.cancelled && (
                <>
                  {t.invoiced < d.total && (
                    <form onSubmit={submit("invoice")}>
                      <h3>Issue internal invoice</h3>
                      <label>
                        Amount in USD
                        <input
                          name="amount"
                          inputMode="decimal"
                          required
                          defaultValue={(
                            (t.invoiced
                              ? d.total - t.invoiced
                              : d.deposit || d.total) / 100
                          ).toFixed(2)}
                        />
                      </label>
                      <label>
                        Due date
                        <input required type="date" name="due" />
                      </label>
                      <button className="button">Record invoice</button>
                    </form>
                  )}
                  {!d.started &&
                    !d.delivery &&
                    (t.net < d.deposit ? (
                      <p>
                        Booking awaits {money(d.deposit - t.net)} in verified
                        funds.
                      </p>
                    ) : (
                      <form onSubmit={submit("book")}>
                        <h3>Studio booking</h3>
                        <label>
                          Project
                          <select
                            required
                            name="project"
                            defaultValue={d.project || ""}
                          >
                            <option value="">Select existing project</option>
                            {projects
                              .filter((p) => p.phase !== "Archived")
                              .map((p) => (
                                <option value={p.id} key={p.id}>
                                  {p.title}
                                </option>
                              ))}
                          </select>
                        </label>
                        <p>
                          Times use{" "}
                          {Intl.DateTimeFormat().resolvedOptions().timeZone}.
                        </p>
                        <label>
                          Start
                          <input required type="datetime-local" name="start" />
                        </label>
                        <label>
                          End
                          <input required type="datetime-local" name="end" />
                        </label>
                        <button className="button">
                          {d.start ? "Reschedule" : "Book studio"}
                        </button>
                      </form>
                    ))}
                  {d.project && !d.delivery && (
                    <section>
                      <h3>Readiness</h3>
                      {d.blocked && <p>Blocked · {d.blocked}</p>}
                      {!d.readiness ? (
                        <form onSubmit={submit("ready")}>
                          {prerequisites.map((k) => (
                            <label key={k}>
                              {k} evidence
                              <input name={k} maxLength={400} required />
                            </label>
                          ))}
                          <button className="button">
                            Confirm prerequisites
                          </button>
                        </form>
                      ) : !d.started ? (
                        <button
                          className="button"
                          onClick={() => run("startWork")}
                        >
                          Start work
                        </button>
                      ) : (
                        <p>In progress</p>
                      )}
                      {!d.blocked && (
                        <form onSubmit={submit("block")}>
                          <label>
                            Missing prerequisite and responsible person
                            <input name="reason" required />
                          </label>
                          <button className="button">Mark blocked</button>
                        </form>
                      )}
                    </section>
                  )}
                  {d.delivery && !d.verified && (
                    <form onSubmit={submit("verifyDelivery")}>
                      <label>
                        Verification evidence
                        <input required name="evidence" />
                      </label>
                      <button className="button">Verify delivery</button>
                    </form>
                  )}
                  {d.verified && !d.closed && (
                    <button
                      className="button"
                      onClick={() => run("closeProject")}
                    >
                      Close verified project
                    </button>
                  )}
                  {d.closed && <p>Closed · {d.closed}</p>}
                  {d.started && !d.blocked && !d.delivery && (
                    <form onSubmit={submit("deliver")}>
                      <label>
                        Delivered work and handoff reference
                        <textarea required name="delivery" />
                      </label>
                      <button className="button">Record delivery</button>
                    </form>
                  )}
                </>
              )}
              {!d.cancelled && (
                <details>
                  <summary>Cancel agreement</summary>
                  <p>
                    Close outstanding test links before cancelling. Refunds
                    require separate action in Square.
                  </p>
                  <form onSubmit={submit("cancel")}>
                    <label>
                      Reason and refund plan
                      <textarea name="reason" required />
                    </label>
                    <button className="button">Confirm cancellation</button>
                  </form>
                </details>
              )}
              <details>
                <summary>Revision history</summary>
                {result.history.map((v) => (
                  <p key={v.version}>
                    {new Date(v.recorded * 1000).toLocaleString()} · {v.action}{" "}
                    · {money(v.snapshot.total)} · {v.snapshot.scope} ·{" "}
                    {v.snapshot.terms}
                  </p>
                ))}
              </details>
              <button
                className="button"
                disabled={!result.reporting}
                onClick={() => run("sync")}
              >
                Sync totals to Supabase
              </button>
            </>
          )}
          {!d?.acceptance && !d?.cancelled && (
            <form onSubmit={submit("quote")}>
              <h3>{d ? "Revise quote" : "New quote"}</h3>
              <label>
                Scope and deliverables
                <textarea required name="scope" defaultValue={d?.scope} />
              </label>
              <label>
                Included service units
                <input
                  type="number"
                  min="0"
                  name="allowance"
                  defaultValue={d?.allowance ?? 0}
                />
              </label>
              <label>
                Total USD
                <input
                  required
                  inputMode="decimal"
                  name="total"
                  defaultValue={d && d.total / 100}
                />
              </label>
              <label>
                Deposit USD
                <input
                  required
                  inputMode="decimal"
                  name="deposit"
                  defaultValue={d ? d.deposit / 100 : 0}
                />
              </label>
              <label>
                Cancellation and refund terms
                <textarea required name="terms" defaultValue={d?.terms} />
              </label>
              <button className="button">Save quote</button>
            </form>
          )}
        </fieldset>
      )}
    </section>
  );
}
