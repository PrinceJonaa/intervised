import type { Env } from "./worker.ts";
import { validEntry, type Entry } from "../src/entries.ts";
const reply = (value: object, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function shared(db: Env["DB"], token: unknown) {
  if (typeof token !== "string" || !/^[-a-f0-9]{36}$/.test(token))
    return reply({}, 404);
  const row = await db
    .prepare("SELECT payload FROM academy_entries WHERE share=?")
    .bind(token)
    .first();
  if (!row) return reply({}, 404);
  const { kind, title, body, proof, link } = JSON.parse(
    String(row.payload),
  ) as Entry;
  return kind === "Project"
    ? reply({ project: { title, body, proof, link } })
    : reply({}, 404);
}
export async function notebook(
  db: Env["DB"],
  owner: string,
  input: Record<string, unknown>,
) {
  const { op, id, revision, entry } = input;
  if (op === "entries") {
    const [rows] = await db.batch([
      db
        .prepare(
          "SELECT id,payload,updated,revision,share FROM academy_entries WHERE owner=? ORDER BY updated DESC,id",
        )
        .bind(owner),
    ]);
    return reply({
      entries: rows.results.map((r) => ({
        ...r,
        payload: JSON.parse(String(r.payload)),
      })),
    });
  }
  if (op === "addEntry" && validEntry(entry)) {
    const row = await db
      .prepare(
        "INSERT INTO academy_entries(owner,id,payload) SELECT ?,?,? WHERE (SELECT count(*) FROM academy_entries WHERE owner=?)<200 RETURNING id",
      )
      .bind(owner, crypto.randomUUID(), JSON.stringify(entry), owner)
      .first();
    return row ? reply(row) : reply({}, 409);
  }
  if (
    typeof id !== "string" ||
    typeof revision !== "number" ||
    !Number.isInteger(revision)
  )
    return reply({}, 400);
  const where = " WHERE owner=? AND id=? AND revision=?";
  if (op === "entryHistory") {
    const row = await db
      .prepare("SELECT history FROM academy_entries" + where)
      .bind(owner, id, revision)
      .first();
    return row
      ? reply({ history: JSON.parse(String(row.history)) })
      : reply({}, 409);
  }
  let stmt;
  const suffix =
    ",revision=revision+1,updated=unixepoch()" + where + " RETURNING id";
  if (op === "editEntry" && validEntry(entry)) {
    stmt = db
      .prepare(
        "UPDATE academy_entries SET history=json_insert(CASE WHEN json_array_length(history)>=10 THEN json_remove(history,'$[0]') ELSE history END,'$[#]',json_object('at',updated,'entry',json(payload))),payload=?,share=NULL" +
          suffix,
      )
      .bind(JSON.stringify(entry), owner, id, revision);
  } else if (op === "deleteEntry") {
    stmt = db
      .prepare("DELETE FROM academy_entries" + where + " RETURNING id")
      .bind(owner, id, revision);
  } else if (op === "publishEntry" || op === "hideEntry") {
    stmt = db
      .prepare(
        "UPDATE academy_entries SET share=?,revision=revision+1" +
          where +
          " AND json_extract(payload,'$.kind')='Project' RETURNING id",
      )
      .bind(
        op === "publishEntry" ? crypto.randomUUID() : null,
        owner,
        id,
        revision,
      );
  } else return reply({}, 400);
  return (await stmt.first()) ? reply({ ok: true }) : reply({}, 409);
}
