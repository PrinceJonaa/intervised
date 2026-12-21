import type { Env } from "./worker.ts";
import { advance, type Fields, type Project } from "../src/academy.ts";
const member =
  "SELECT s.principal,s.expires AS sessionUntil FROM member_sessions s JOIN studio_members m USING(principal) WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1";
const scope = `SELECT g.*,s.principal AS who,s.sessionUntil FROM assignment_grants g JOIN studio_members a ON a.principal=g.manager AND a.active=1 JOIN studio_members b ON b.principal=g.member AND b.active=1 JOIN (${member}) s ON s.principal IN(g.manager,g.member) WHERE g.manager<>g.member`;
const join =
  " FROM academy_events e JOIN access g ON g.manager=e.manager AND g.member=e.member ";
export async function academy(
  { DB }: Env,
  digest: string,
  input: Record<string, unknown>,
) {
  const reply = (status: number, body: object) =>
    Response.json(body, {
      status,
      headers: { "cache-control": "private, no-store" },
    });
  const deny = () =>
    reply(403, { error: "Sign in with an active Academy assignment." });
  const { step, id, version, label } = input;
  const read = async () => {
    const [access, rows] = await DB.batch([
      DB.prepare(
        `SELECT sessionUntil,label,manager=who AS lead FROM (${scope})`,
      ).bind(digest),
      DB.prepare(
        `WITH access AS (${scope}) SELECT e.*,g.label,g.who=e.manager AS lead ${join} ORDER BY e.project,e.version`,
      ).bind(digest),
    ]);
    if (!access.results.length) return deny();
    const map = new Map<string, Project>();
    for (const r of rows.results) {
      const key = String(r.project),
        events = map.get(key)?.events || [];
      events.push({
        step: String(r.step),
        data: JSON.parse(String(r.payload)),
        at: Number(r.recorded),
        lead: r.actor === r.manager,
      });
      map.set(key, {
        id: key,
        label: String(r.label),
        lead: !!r.lead,
        phase: String(r.phase),
        version: Number(r.version),
        events,
        expires: Number(r.expires),
        remaining: Number(r.remaining),
        consent: !!r.consent,
      });
    }
    return reply(200, {
      sessionUntil: access.results[0].sessionUntil,
      people: access.results.filter((r) => r.lead).map((r) => r.label),
      projects: [...map.values()].sort(
        (a, b) => b.events.at(-1)!.at - a.events.at(-1)!.at,
      ),
    });
  };
  if (step === undefined) return read();
  if (
    typeof step !== "string" ||
    !input.data ||
    typeof input.data !== "object" ||
    Array.isArray(input.data)
  )
    return deny();
  const data = input.data as Fields,
    create = step === "Propose";
  if (
    create
      ? typeof label !== "string"
      : typeof id !== "string" || typeof version !== "number"
  )
    return deny();
  const row = create
    ? null
    : await DB.prepare(
        `WITH access AS (${scope}) SELECT e.*,g.who=e.manager AS lead ${join} WHERE project=? AND version=?`,
      )
        .bind(digest, String(id), Number(version))
        .first();
  if (!create && !row) return deny();
  let phase;
  try {
    phase = advance(
      String(row?.phase ?? "New"),
      step,
      data,
      create || !!row?.lead,
      !!row?.consent,
    );
  } catch (e) {
    return reply(400, { error: (e as Error).message });
  }
  const reset = ["Close", "Verify", "Revoke", "Deliver", "Block"].includes(
    step,
  );
  const expires =
    step === "Grant"
      ? Math.floor(Date.now() / 1000) + 3600 * Number(data["Lifetime in hours"])
      : reset
        ? 0
        : Number(row?.expires ?? 0);
  const remaining =
    step === "Grant"
      ? Number(data["Run limit"])
      : reset
        ? 0
        : Number(row?.remaining ?? 0) - (step === "Experiment" ? 1 : 0);
  const consent =
    step === "Credit" ? 1 : step === "Withdraw" ? 0 : Number(row?.consent ?? 0);
  const insert = `WITH access AS (${scope}) INSERT INTO academy_events(project,version,manager,member,actor,phase,step,payload,expires,remaining,consent) SELECT ?,?,g.manager,g.member,g.who,?,?,?,?,?,? `;
  let query = create
    ? "FROM access g WHERE g.manager=g.who AND g.label=?"
    : join +
      " WHERE e.project=? AND e.version=? AND e.version=(SELECT max(version) FROM academy_events WHERE project=e.project)";
  if (step === "Accept")
    query +=
      " AND NOT EXISTS(SELECT 1 FROM academy_latest t JOIN assignment_grants active ON active.member=t.member AND active.manager=t.manager JOIN studio_members m ON m.principal=t.manager AND m.active=1 WHERE t.member=e.member AND t.phase NOT IN ('Proposed','Question','Closed','Declined','Verified'))";
  if (step === "Experiment")
    query += " AND e.expires>unixepoch() AND e.remaining>0";
  if (step === "Review")
    query +=
      " AND EXISTS(SELECT 1 FROM academy_events x WHERE x.project=e.project AND x.version=? AND x.step='Experiment')";
  if (step === "Reuse")
    query +=
      " AND (SELECT json_extract(x.payload,'$.Finding') FROM academy_events x WHERE x.project=e.project AND x.step='Review' AND json_extract(x.payload,'$.\"Experiment revision\"')=? ORDER BY version DESC LIMIT 1)='Candidate'";
  const extra = create
    ? [String(label)]
    : [
        String(id),
        Number(version),
        ...(step === "Reuse"
          ? [data["Experiment revision"]]
          : step === "Review"
            ? [Number(data["Experiment revision"])]
            : []),
      ];
  const saved = await DB.prepare(
    insert + query + " ON CONFLICT DO NOTHING RETURNING version",
  )
    .bind(
      digest,
      create ? crypto.randomUUID() : String(id),
      create ? 1 : Number(version) + 1,
      phase,
      step,
      JSON.stringify(data),
      expires,
      remaining,
      consent,
      ...extra,
    )
    .first();
  if (!saved)
    return reply(409, {
      error:
        "Check access, revision, Lab allowance and active commitments. Refresh before retrying.",
    });
  return read();
}
