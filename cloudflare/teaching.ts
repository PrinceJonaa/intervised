import type { Env } from "./worker.ts";
import {
  validLesson,
  codePattern,
  audiences,
  type Audience,
} from "../src/authoring.ts";

const reply = (data: object, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const missing = () => reply({}, 404);
const faculty =
  "SELECT principal FROM academy_instructors JOIN studio_members USING(principal) WHERE active=1";
const permission = `FROM academy_editions e WHERE e.author IN (${faculty}) AND e.state='Published'
 AND e.revision=(SELECT max(revision) FROM academy_editions WHERE id=e.id AND state<>'Draft')
 AND (e.audience='Public' OR (e.audience='Profile' AND ?<>'')
 OR (e.audience='Enrolled' AND EXISTS(SELECT 1 FROM academy_roster WHERE instructor=e.author AND code=?))
 OR (e.audience='Assigned' AND EXISTS(SELECT 1 FROM json_each(e.targets) WHERE value=?))
 OR (?=1 AND (e.audience='Instructor' OR e.author=?)))`;
// Only the author can edit or inspect drafts. Instructor-only releases require a studio session.
export async function teaching(
  db: Env["DB"],
  input: Record<string, unknown>,
  principal: string,
  studio: boolean,
  scope: string,
  code: string,
) {
  const { op, id, revision, lesson, audience, targets, state } = input;
  const teacher =
    studio &&
    !!(await db
      .prepare(faculty + " AND principal=?")
      .bind(principal)
      .first());
  const args = [code, code, code, teacher ? 1 : 0, principal];
  if (op === "classList") {
    const [list] = await db.batch([
      db
        .prepare(
          "SELECT id,revision,audience,json_extract(lesson,'$.title') title,json_extract(lesson,'$.goal') goal " +
            permission +
            " ORDER BY created DESC,id",
        )
        .bind(...args),
    ]);
    return reply({ teacher, code, list: list.results });
  }
  if (op === "classRead") {
    if (typeof id !== "string") return missing();
    const row = await db
      .prepare("SELECT id,revision,audience,lesson " + permission + " AND id=?")
      .bind(...args, id)
      .first();
    return row
      ? reply({ ...row, lesson: JSON.parse(String(row.lesson)) })
      : missing();
  }
  if (!teacher || scope !== input.scope) return missing();
  if (op === "classDesk") {
    const [history, people] = await db.batch([
      db
        .prepare(
          "SELECT id,revision,state,audience,created,json_extract(lesson,'$.title') title FROM academy_editions WHERE author=? ORDER BY created DESC,revision DESC",
        )
        .bind(principal),
      db
        .prepare(
          "SELECT code FROM academy_roster WHERE instructor=? ORDER BY code",
        )
        .bind(principal),
    ]);
    return reply({
      history: history.results,
      people: people.results.map((r) => r.code),
    });
  }
  if (op === "classEnroll" || op === "classRemove") {
    if (typeof input.code !== "string" || !codePattern.test(input.code))
      return reply({}, 400);
    await db.batch([
      db
        .prepare(
          op === "classEnroll"
            ? "INSERT OR IGNORE INTO academy_roster VALUES(?,?)"
            : "DELETE FROM academy_roster WHERE instructor=? AND code=?",
        )
        .bind(principal, input.code),
    ]);
    return reply({ ok: true });
  }
  if (
    typeof id !== "string" ||
    typeof revision !== "number" ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    return reply({}, 400);
  if (op === "classEdit") {
    const row = await db
      .prepare(
        "SELECT id,revision,state,audience,targets,lesson,created FROM academy_editions WHERE author=? AND id=? AND revision=?",
      )
      .bind(principal, id, revision)
      .first();
    return row
      ? reply({
          ...row,
          targets: JSON.parse(String(row.targets)),
          lesson: JSON.parse(String(row.lesson)),
        })
      : missing();
  }
  if (
    op !== "classWrite" ||
    !["Draft", "Published", "Withdrawn"].includes(String(state)) ||
    typeof state !== "string" ||
    !audiences.includes(audience as Audience) ||
    typeof audience !== "string" ||
    !Array.isArray(targets) ||
    targets.length > 50 ||
    !targets.every((t) => typeof t === "string" && codePattern.test(t)) ||
    !validLesson(lesson, state === "Published") ||
    (state === "Published" && audience === "Assigned" && !targets.length) ||
    !id !== (revision === 0) ||
    (!id && state === "Withdrawn")
  )
    return reply({}, 400);
  const key = id || crypto.randomUUID();
  const row = await db
    .prepare(
      `INSERT INTO academy_editions(id,revision,author,state,audience,targets,lesson)
 SELECT ?,?,?,?,?,?,? WHERE ? IN (${faculty}) AND ?=coalesce((SELECT max(revision) FROM academy_editions WHERE id=? AND author=?),0)
 ON CONFLICT DO NOTHING RETURNING id,revision`,
    )
    .bind(
      key,
      revision + 1,
      principal,
      state,
      audience,
      JSON.stringify(audience === "Assigned" ? targets : []),
      JSON.stringify(lesson),
      principal,
      revision,
      key,
      principal,
    )
    .first();
  return row ? reply(row) : reply({}, 409);
}
