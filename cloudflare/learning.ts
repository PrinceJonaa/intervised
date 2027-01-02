import { teaching } from "./teaching.ts";
import { notebook, shared } from "./notebook.ts";
import type { Env } from "./worker.ts";
import { supabaseIdentity } from "./e05.ts";
import { validLibrary } from "../src/learningModel.ts";
import { episodes, examples } from "./episodes.ts";

const reply = (value: object, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const denied = () => reply({ signedIn: false }, 403);
export async function learning(
  req: Request,
  env: Env,
  studio: string,
  input: Record<string, unknown>,
  hash: (text: string) => Promise<string>,
) {
  const token = req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-learner=([a-f0-9]{64})(?:;|$)/)?.[1];
  const digest = token ? await hash(token) : "";
  const db = env.DB;
  if (input.op === "sharedProject") return shared(db, input.token);
  if (input.op === "login" || input.op === "logout") {
    let raw = "",
      ttl = 0;
    const writes = [
      db
        .prepare(
          "DELETE FROM learner_sessions WHERE digest=? OR expires<=unixepoch()",
        )
        .bind(digest),
    ];
    if (input.op === "login") {
      if (!env.AUTH_REF || !req.headers.has("authorization")) return denied();
      const verified = await supabaseIdentity(req, env);
      if (!verified.ok) return denied();
      const who = (await verified.json()) as {
        principal: string;
        expires: number;
        mfa: boolean;
      };
      ttl = Math.min(3600, who.expires - Math.floor(Date.now() / 1000));
      if (!who.mfa || !who.principal || ttl <= 0) return denied();
      raw =
        crypto.randomUUID().replaceAll("-", "") +
        crypto.randomUUID().replaceAll("-", "");
      writes.push(
        db
          .prepare("INSERT INTO learner_sessions VALUES(?,?,unixepoch()+?)")
          .bind(await hash(raw), who.principal, ttl),
      );
    }
    await db.batch(writes);
    const r = reply({ signedIn: !!raw });
    r.headers.set(
      "Set-Cookie",
      "__Host-learner=" +
        raw +
        "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" +
        ttl,
    );
    return r;
  }
  const member = studio
    ? await db
        .prepare(
          "SELECT principal,expires FROM member_sessions JOIN studio_members USING(principal) WHERE digest=? AND expires>unixepoch() AND active=1",
        )
        .bind(studio)
        .first()
    : null;
  const session =
    member ||
    (digest
      ? await db
          .prepare(
            "SELECT principal,expires FROM learner_sessions WHERE digest=? AND expires>unixepoch()",
          )
          .bind(digest)
          .first()
      : null);
  if (typeof input.op === "string" && input.op.startsWith("class")) {
    const who = session ? String(session.principal) : "";
    return teaching(
      db,
      input,
      who,
      !!member,
      who ? await hash("academy:" + who) : "",
      who ? (await hash("roster:" + who)).slice(0, 32) : "",
    );
  }
  if (!session)
    return input.op === "load" ? reply({ signedIn: false }) : denied();
  const principal = String(session.principal);
  const scope = await hash("academy:" + principal);
  if (
    input.op === "entries" ||
    input.op === "entryHistory" ||
    String(input.op).endsWith("Entry")
  )
    return input.scope === scope
      ? notebook(db, principal, input)
      : reply({}, 400);
  if (input.op === "episode") {
    const id = String(input.id);
    return Object.hasOwn(episodes, id)
      ? reply({
          steps: episodes[id],
          examples: examples[id],
          expires: session.expires,
        })
      : reply({}, 404);
  }
  if (input.op === "save") {
    if (
      input.scope !== scope ||
      !validLibrary(input.library) ||
      !Number.isSafeInteger(input.revision)
    )
      return reply({ error: "Check progress and retry." }, 400);
    const value = JSON.stringify(input.library);
    const result =
      input.revision === 0
        ? await db
            .prepare(
              "INSERT INTO learning_progress(principal,library) VALUES(?,?) ON CONFLICT DO NOTHING RETURNING revision",
            )
            .bind(principal, value)
            .first()
        : await db
            .prepare(
              "UPDATE learning_progress SET library=?,revision=revision+1,updated=unixepoch() WHERE principal=? AND revision=? RETURNING revision",
            )
            .bind(value, principal, Number(input.revision))
            .first();
    if (result) return reply({ revision: result.revision });
  } else if (input.op !== "load") return reply({}, 400);
  const row = await db
    .prepare("SELECT revision,library FROM learning_progress WHERE principal=?")
    .bind(principal)
    .first();
  return reply(
    {
      signedIn: true,
      studio: !!member,
      scope,
      expires: session.expires,
      revision: row?.revision ?? 0,
      library: JSON.parse(String(row?.library || "{}")),
    },
    input.op === "save" ? 409 : 200,
  );
}
