import {learning} from "./learning.ts";
import {orderFile} from "./orderFiles.ts";
import { orderAction } from "./orders.ts";
import { hasPictogram } from "../src/editorialText.ts";
import { academy } from "./academy.ts";
import {
  e11ClientPortal,
  e11ClientHold,
  e11ClientCheckoutPreview,
  e11ClientHoldStatus,
  e11ClientReleaseHold,
  e11Owner,
  publicAvailability,
  publicCatalog,
  publicQuote,
} from "./e11.ts";
import { pushAction } from "./push.ts";
import {
  content,
  supabaseIdentity,
  client,
  webhook,
  published,
} from "./e05.ts";
import { transition, mirror, squareMode } from "./commercial.ts";
import type { Deal } from "../src/commercial.ts";
import { catalog } from "../src/catalog.ts";

// The only public operations are submission and a read-free availability check.
// Keep request bodies and customer details out of Worker logs.
type Statement = {
  bind(...args: (string | number | null)[]): Statement;
  first(): Promise<Record<string, unknown> | null>;
};
export type Env = {
  GOOGLE_CALENDAR_ID?: string; GOOGLE_CLIENT_ID?:string; GOOGLE_CLIENT_SECRET?:string; GOOGLE_REFRESH_TOKEN?:string;
  E11_SELF_SERVICE_HOLDS?: string;
  AUTH_REF?: string;
  AUTH_PUBLISHABLE?: string;
  SQUARE_WEBHOOK_URL?: string;
  SQUARE_WEBHOOK_KEY?: string;
  SQUARE_MERCHANT?: string;
  PREVIEW_RELEASES?: string;
  SQUARE_SANDBOX_TOKEN?: string;
  SQUARE_PRODUCTION_TOKEN?: string;
  SQUARE_ENVIRONMENT?: string;
  SQUARE_LOCATION?: string;
  SQUARE_AFTERPAY_ENABLED?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  REPORTING_REF?: string;
  REPORTING_SECRET?: string;
  MEDIA?: {
    put(
      key: string,
      value: Uint8Array,
      options: { onlyIf: { etagDoesNotMatch: string } },
    ): Promise<unknown>;
    get(key: string): Promise<{ body: ReadableStream } | null>;
  };
  IDENTITY?: { fetch(url: string, init: RequestInit): Promise<Response> };
  DB: {
    prepare(query: string): Statement;
    batch(
      statements: Statement[],
    ): Promise<{ results: Record<string, unknown>[] }[]>;
  };
  LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
};
const origins = new Set([
  "https://www.intervised.com",
  "https://intervised.com",
  "https://intervised.vercel.app",
]);
const maxBytes = 24000;
const response = (status: number, body: object) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const reject = (status: number, error: string) => response(status, { error });
async function bodyOf(req: Request) {
  if (!req.body || Number(req.headers.get("content-length")) > maxBytes)
    return null;
  const reader = req.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (size + value.length > maxBytes) {
      await reader.cancel();
      return null;
    }
    buffer.set(value, size);
    size += value.length;
  }
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        buffer.subarray(0, size),
      ),
    );
  } catch {
    return null;
  }
}
const valid = (s: unknown, min: number, max: number): s is string =>
  typeof s === "string" &&
  s.trim().length >= min &&
  s.length <= max &&
  !s.includes("\0");
async function hash(text: string) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
  );
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
// The private identity binding verifies the upstream session and MFA independently.
async function studioSession(req: Request, env: Env) {
  if (
    req.method !== "POST" ||
    !origins.has(req.headers.get("origin") || "") ||
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return reject(403, "Access denied.");
  const input = await bodyOf(req);
  const action = input?.action;
  const old = req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-review=([a-f0-9]{64})(?:;|$)/)?.[1];
  const digest = old ? await hash(old) : "";
  if(input && action==="learn") return learning(req,env,digest,input,hash);
  if(input && action==="store"){if(env.LIMIT && !(await env.LIMIT.limit({key:"store:"+req.headers.get("CF-Connecting-IP")})).success)return reject(429,"Please retry in a minute.");return orderAction(env,digest,input,hash)}
  if (input && action === "academy") return academy(env, digest, input);
  if (input && action === "e11") return e11Owner(env, digest, input);
  if (input && action === "e11ClientReleaseHold") return e11ClientReleaseHold(env, digest, input);
  if (input && action === "e11ClientHoldStatus") return e11ClientHoldStatus(env, digest);
  if (input && action === "e11ClientCheckoutPreview") return e11ClientCheckoutPreview(env, digest, input);
  if (input && action === "e11ClientHold") return e11ClientHold(env, digest, input);
  if (input && action === "e11Client") return e11ClientPortal(env, digest);
  if (input && action === "push") return pushAction(env, digest, input);
  const cookie = (token: string, seconds: number) => {
    const result = response(200, { signedIn: !!token });
    result.headers.set(
      "Set-Cookie",
      "__Host-review=" +
        token +
        "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" +
        seconds,
    );
    if (env.AUTH_REF)
      result.headers.append(
        "Set-Cookie",
        "__Host-studio-assertion=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0",
      );
    return result;
  };
  if (action === "logout") {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM member_sessions WHERE digest=?").bind(digest),
    ]);
    return cookie("", 0);
  }
  if (
    ["file", "reply", "checkPayment"].includes(action) ||
    action === "agreements" ||
    action === "sign" ||
    action === "restore"
  )
    return client(env, digest, input);
  if (action === "revokeSessions") {
    const gate =
      "SELECT m.principal FROM member_sessions s JOIN studio_members m USING(principal) WHERE s.digest=? AND m.active AND s.expires>unixepoch()";
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO identity_events(principal,actor,operation) SELECT principal,principal,'revoke_all' FROM (" +
          gate +
          ")",
      ).bind(digest),
      env.DB.prepare(
        "DELETE FROM member_sessions WHERE principal IN (" + gate + ")",
      ).bind(digest),
    ]);
    return cookie("", 0);
  }
  if (action === "owner") {
    const gate =
      "SELECT s.principal FROM member_sessions s JOIN studio_members m ON m.principal=s.principal JOIN studio_owners o ON o.principal=s.principal WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1 AND o.active=1";
    const actor = await env.DB.prepare(gate).bind(digest).first();
    if (!actor) return reject(403, "Owner access required.");
    const op = input.operation;
    if (op === "content") return content(env, digest, gate, input);
    const inbox = "i.details NOT GLOB 'Academy review request — *'";
    if (op === "commercial") {
      const auth = `SELECT principal FROM finance_access WHERE active=1 AND principal=(${gate})`;
      if (!(await env.DB.prepare(auth).bind(digest).first()))
        return reject(403, "Finance access required.");
      const receipt = input.receipt;
      if (
        !valid(receipt, 15, 15) ||
        !(await env.DB.prepare(
          "SELECT receipt FROM inquiries i WHERE receipt=? AND " + inbox,
        )
          .bind(receipt)
          .first())
      )
        return reject(404, "Unknown inquiry.");
      const row = await env.DB.prepare(
        "SELECT snapshot FROM commercial_current WHERE receipt=?",
      )
        .bind(receipt)
        .first();
      const old: Deal | undefined = row
        ? JSON.parse(String(row.snapshot))
        : undefined;
      const history = async () => {
        const [rows] = await env.DB.batch([
          env.DB.prepare(
            `SELECT version,action,recorded,snapshot FROM commercial_history WHERE receipt=? AND EXISTS(${auth}) ORDER BY version DESC`,
          ).bind(receipt, digest),
        ]);
        return response(200, {
          grant: await env.DB.prepare(
            `SELECT version,client,active FROM current_grants WHERE receipt=? AND EXISTS(${auth})`,
          )
            .bind(receipt, digest)
            .first(),
          history: rows.results.map((x) => ({
            ...x,
            snapshot: JSON.parse(String(x.snapshot)),
          })),
          sandbox: squareMode(env) === "sandbox",
          live: squareMode(env) === "production",
          reporting: !!(env.REPORTING_REF && env.REPORTING_SECRET),
        });
      };
      if (input.step === "load") return history();
      if (input.step === "grant" || input.step === "revoke") {
        if (
          !old ||
          !valid(input.client, 1, 200) ||
          !Number.isSafeInteger(input.grantVersion)
        )
          return reject(400, "Choose an active client.");
        const saved = await env.DB.prepare(
          `INSERT INTO client_grants(receipt,version,client,sponsor,active) SELECT ?,?,m.principal,o.principal,? FROM (${auth}) o JOIN studio_members m ON m.principal=? WHERE m.principal<>o.principal AND (m.active OR ?=0) AND EXISTS(SELECT 1 FROM commercial_current WHERE receipt=? AND version=?) AND coalesce((SELECT version FROM current_grants WHERE receipt=?),0)=? AND NOT EXISTS(SELECT 1 FROM current_grants WHERE receipt=? AND active AND client<>m.principal) AND (?=1 OR EXISTS(SELECT 1 FROM current_grants WHERE receipt=? AND client=m.principal AND active)) ON CONFLICT DO NOTHING RETURNING version`,
        )
          .bind(
            receipt,
            input.grantVersion + 1,
            Number(input.step === "grant"),
            digest,
            input.client,
            Number(input.step === "grant"),
            receipt,
            input.version,
            receipt,
            input.grantVersion,
            receipt,
            Number(input.step === "grant"),
            receipt,
          )
          .first();
        return saved
          ? history()
          : reject(409, "Check client identity and refresh.");
      }
      if (input.version !== (old?.version ?? 0))
        return reject(409, "Refresh the agreement.");
      if (
        input.step === "book" &&
        !(await env.DB.prepare(
          "SELECT id FROM workspace_items WHERE kind='Projects' AND id=?",
        )
          .bind(String(input.project))
          .first())
      )
        return reject(400, "Choose a project.");
      let d: Deal;
      try {
        if (input.step === "sync" && old) {
          await mirror(old, env);
          return history();
        }
        if (input.step === "shareFile" || input.step === "message") {
          if (
            !old ||
            old.cancelled ||
            !old.acceptance ||
            !valid(input.note, 1, 1200)
          )
            return reject(400, "Check the agreement and message.");
          d = structuredClone(old);
          d.version++;
          const entry: NonNullable<Deal["thread"]>[number] = {
            note: input.note,
            version: d.version,
            by: "Studio",
          };
          if (input.step === "shareFile") {
            const file = await env.DB.prepare(
              "SELECT title,mime FROM private_clips WHERE owner=? AND checksum=?",
            )
              .bind(String(actor.principal), String(input.checksum))
              .first();
            if (!file || !env.MEDIA)
              return reject(404, "Choose one of your private clips.");
            entry.file = {
              title: String(file.title),
              mime: String(file.mime),
              key:
                "clips/" +
                (await hash(String(actor.principal))) +
                "/" +
                input.checksum,
            };
          }
          (d.thread ??= []).push(entry);
        } else d = await transition(old, input, env);
      } catch (e) {
        return reject(
          400,
          e instanceof Error && e.constructor === Error
            ? e.message
            : "Check the request or provider connection.",
        );
      }
      if (d === old) return history();
      const payment =
        d.bills.find(
          (b) => b.payment && !old?.bills.some((o) => o.payment === b.payment),
        )?.payment ?? null;
      const saved = await env.DB.prepare(
        `INSERT INTO commercial_history(receipt,version,actor,action,snapshot,payment_id) SELECT ?,?,principal,?,?,? FROM (${auth}) WHERE NOT EXISTS(SELECT 1 FROM commercial_current WHERE receipt<>? AND json_extract(snapshot,'$.cancelled') IS NULL AND json_extract(snapshot,'$.start')<? AND json_extract(snapshot,'$.end')>? AND ?='book') ON CONFLICT DO NOTHING RETURNING version`,
      )
        .bind(
          receipt,
          d.version,
          input.step,
          JSON.stringify(d),
          payment,
          digest,
          receipt,
          d.end ?? null,
          d.start ?? null,
          input.step,
        )
        .first();
      return saved
        ? history()
        : reject(
            409,
            "Check for a booking conflict, duplicate payment or stale record.",
          );
    }
    if (op === "readInquiry" && valid(input.id, 15, 15)) {
      const row = await env.DB.prepare(
        `SELECT i.email,i.details,i.schedule,i.budget,i.timing FROM inquiries i WHERE i.receipt=? AND ${inbox} AND EXISTS(${gate})`,
      )
        .bind(input.id, digest)
        .first();
      return row ? response(200, row) : reject(404, "Inquiry unavailable.");
    }
    const revision =
      "coalesce((SELECT max(version) FROM studio_events WHERE target=?),0)";
    if (op !== "load") {
      const { id, version, value } = input;
      if (!valid(id, 1, 200) || !Number.isSafeInteger(version) || version < 0)
        return reject(400, "Check the record.");
      let stmt: Statement;
      let target: string;
      let note: string;
      if (op === "project") {
        if (
          !/^[a-f0-9-]{36}$/.test(id) ||
          !valid(input.title, 1, 120) ||
          !valid(input.details, 1, 2000) ||
          !valid(input.label, 1, 120)
        )
          return reject(400, "Check project fields.");
        target = "project-" + id;
        note = "Active";
        stmt = env.DB.prepare(
          `INSERT INTO workspace_items(id,principal,kind,title,details) SELECT ?,g.member,'Projects',?,? FROM assignment_grants g JOIN studio_members m ON m.principal=g.member WHERE g.manager=(${gate}) AND m.active=1 AND g.label=? AND ?=0 ON CONFLICT DO NOTHING RETURNING id`,
        ).bind(
          target,
          input.title.trim(),
          input.details.trim(),
          digest,
          input.label,
          version,
        );
      } else if (
        op === "phase" &&
        ["Active", "Awaiting review", "Delivered", "Archived"].includes(value)
      ) {
        target = id;
        note = value;
        stmt = env.DB.prepare(
          `UPDATE workspace_items SET title=title WHERE id=? AND kind='Projects' AND EXISTS(${gate}) AND ${revision}=? RETURNING id`,
        ).bind(id, digest, target, version);
      } else if (
        op === "inquiry" &&
        ["new", "reviewing", "replied", "closed"].includes(value)
      ) {
        target = "inbox-" + id;
        note = value;
        stmt = env.DB.prepare(
          `UPDATE inquiries AS i SET status=? WHERE receipt=? AND ${inbox} AND EXISTS(${gate}) AND ${revision}=? RETURNING receipt`,
        ).bind(value, id, digest, target, version);
      } else if (op === "teamAccess" && typeof value === "boolean") {
        target =
          "team-" +
          Array.from(String(actor.principal)).length +
          "-" +
          actor.principal +
          "-" +
          id;
        note = value ? "Assigned access" : "Removed access";
        if (value) {
          if (!valid(input.label, 1, 120))
            return reject(400, "Enter a distinct team name.");
          stmt = env.DB.prepare(
            `INSERT INTO assignment_grants(manager,member,label) SELECT a.principal,m.principal,? FROM (${gate}) a JOIN studio_members m ON m.principal=? WHERE m.active=1 AND m.principal<>a.principal AND ${revision}=? ON CONFLICT DO NOTHING RETURNING member`,
          ).bind(input.label.trim(), digest, id, target, version);
        } else
          stmt = env.DB.prepare(
            `DELETE FROM assignment_grants WHERE manager=(${gate}) AND member=? AND ${revision}=? RETURNING member`,
          ).bind(digest, id, target, version);
      } else return reject(400, "Unknown owner action.");
      const [changed] = await env.DB.batch([
        stmt,
        env.DB.prepare(
          "INSERT INTO studio_events(target,version,actor,operation,value) SELECT ?,?,?,?,? WHERE changes()=1",
        ).bind(target, version + 1, String(actor.principal), op, note),
      ]);
      if (!changed.results.length)
        return reject(
          409,
          "Refresh the dashboard and check for a duplicate name or changed record.",
        );
    }
    const query = (sql: string) =>
      env.DB.prepare("WITH me AS (" + gate + ") " + sql).bind(digest);
    const [people, projects, messages, events, stats] = await env.DB.batch([
      query(
        `SELECT m.principal AS id,m.active,g.label,coalesce((SELECT max(version) FROM studio_events WHERE target='team-'||length(me.principal)||'-'||me.principal||'-'||m.principal),0) AS version FROM me CROSS JOIN studio_members m LEFT JOIN assignment_grants g ON g.manager=me.principal AND g.member=m.principal WHERE m.principal<>me.principal ORDER BY g.label,m.principal`,
      ),
      query(
        `SELECT w.id,w.title,w.details,w.principal AS member,coalesce(e.value,'Active') AS phase,coalesce(e.version,0) AS version FROM me CROSS JOIN workspace_items w LEFT JOIN studio_events e ON e.target=w.id AND e.version=(SELECT max(version) FROM studio_events WHERE target=w.id) WHERE w.kind='Projects' ORDER BY e.recorded DESC,w.title`,
      ),
      query(
        `SELECT i.receipt AS id,i.name,i.service,i.received_at,i.status,coalesce((SELECT max(version) FROM studio_events WHERE target='inbox-'||i.receipt),0) AS version FROM me CROSS JOIN inquiries i WHERE ${inbox} ORDER BY i.status='closed',i.received_at DESC`,
      ),
      query(
        "SELECT target,actor,operation,value,version,recorded FROM me CROSS JOIN studio_events ORDER BY recorded DESC,studio_events.rowid DESC LIMIT 50",
      ),
      query(
        `SELECT (SELECT count(*) FROM workspace_items w JOIN assignment_log l ON l.id=w.id JOIN assignment_grants g ON g.member=w.principal AND g.manager=l.manager WHERE l.manager=me.principal AND w.progress='Ready for review') AS ready,(SELECT count(*) FROM editorial_queue WHERE decision='pending' AND owner<>me.principal) AS photos,(SELECT count(*) FROM inquiries i WHERE i.service='contact' AND i.details GLOB 'Academy review request — *' AND NOT EXISTS(SELECT 1 FROM review_events WHERE inquiry=i.id)) AS samples FROM me`,
      ),
    ]);
    if (!stats.results.length) return reject(403, "Owner access required.");
    return response(200, {
      people: people.results,
      projects: projects.results,
      messages: messages.results,
      events: events.results,
      stats: stats.results[0],
      storage: !!env.MEDIA,
    });
  }
  if (action === "team" || action === "assign") {
    const scope =
      "SELECT g.manager,g.member,g.label FROM assignment_grants g JOIN member_sessions s ON s.principal=g.manager JOIN studio_members a ON a.principal=g.manager JOIN studio_members b ON b.principal=g.member WHERE a.active=1 AND b.active=1 AND s.digest=? AND s.expires>unixepoch()";
    if (!(await env.DB.prepare(scope).bind(digest).first()))
      return reject(403, "Assignment access required.");
    if (action === "assign") {
      if (
        !valid(input.label, 1, 120) ||
        !valid(input.title, 1, 120) ||
        !valid(input.details, 1, 2000) ||
        !valid(input.id, 36, 36) ||
        !/^[a-f0-9-]{36}$/.test(input.id)
      )
        return reject(400, "Check assignment fields.");
      const id = "task-" + input.id;
      const [write] = await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO workspace_items(id,principal,kind,title,details,progress) SELECT ?,member,'Assignments',?,?,'Assigned' FROM (${scope}) WHERE label=? ON CONFLICT DO NOTHING RETURNING id`,
        ).bind(
          id,
          input.title.trim(),
          input.details.trim(),
          digest,
          input.label,
        ),
        env.DB.prepare(
          `INSERT INTO assignment_log(id,manager) SELECT ?,manager FROM (${scope}) WHERE label=? AND changes()=1`,
        ).bind(id, digest, input.label),
      ]);
      if (!write.results.length)
        return reject(409, "Check the queue before retrying.");
    }
    const [people, tasks] = await env.DB.batch([
      env.DB.prepare(`SELECT label FROM (${scope}) ORDER BY label`).bind(
        digest,
      ),
      env.DB.prepare(
        `SELECT g.label,w.title,w.details,w.progress,w.id FROM (${scope}) g JOIN workspace_items w ON w.principal=g.member JOIN assignment_log l ON l.id=w.id AND l.manager=g.manager WHERE w.kind='Assignments' ORDER BY l.created DESC,w.id`,
      ).bind(digest),
    ]);
    return response(200, { people: people.results, tasks: tasks.results });
  }
  if (action === "workspace" || action === "advance") {
    const owner =
      "SELECT s.principal FROM member_sessions s JOIN studio_members m ON m.principal=s.principal WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1";
    if (!(await env.DB.prepare(owner).bind(digest).first()))
      return reject(403, "Sign in again.");
    const delegated = `(NOT EXISTS(SELECT 1 FROM assignment_log l WHERE l.id=workspace_items.id) OR EXISTS(SELECT 1 FROM assignment_log l JOIN assignment_grants g ON g.manager=l.manager AND g.member=workspace_items.principal JOIN studio_members m ON m.principal=g.manager AND m.active WHERE l.id=workspace_items.id)) AND (kind<>'Projects' OR NOT EXISTS(SELECT 1 FROM studio_events e WHERE e.target=workspace_items.id AND e.version=1) OR EXISTS(SELECT 1 FROM studio_events e JOIN assignment_grants g ON g.manager=e.actor AND g.member=workspace_items.principal JOIN studio_members m ON m.principal=e.actor AND m.active WHERE e.target=workspace_items.id AND e.version=1))`;
    if (action === "advance") {
      if (
        !valid(input.id, 1, 128) ||
        !["Assigned", "In progress"].includes(input.progress)
      )
        return reject(400, "Invalid task.");
      const updated = await env.DB.prepare(
        `UPDATE workspace_items SET progress=? WHERE principal=(${owner}) AND kind='Assignments' AND id=? AND progress=? AND ${delegated} RETURNING id`,
      )
        .bind(
          input.progress === "Assigned" ? "In progress" : "Ready for review",
          digest,
          input.id,
          input.progress,
        )
        .first();
      if (!updated) return reject(409, "Refresh your assignments.");
    }
    const [items] = await env.DB.batch([
      env.DB.prepare(
        `SELECT id,kind,title,details,CASE WHEN kind='Projects' THEN (SELECT value FROM studio_events WHERE target=workspace_items.id ORDER BY version DESC LIMIT 1) ELSE progress END AS progress FROM workspace_items WHERE principal=(${owner}) AND ${delegated} ORDER BY title,id`,
      ).bind(digest),
    ]);
    return response(200, { items: items.results });
  }
  if (action === "status") {
    const member = await env.DB.prepare(
      "SELECT EXISTS(SELECT 1 FROM studio_owners o WHERE o.principal=m.principal AND o.active=1) AS owner, EXISTS(SELECT 1 FROM photo_editors e WHERE e.principal=m.principal AND e.active=1) AS editor, EXISTS(SELECT 1 FROM assignment_grants g WHERE g.manager=m.principal) AS manager, EXISTS(SELECT 1 FROM academy_reviewers r WHERE r.principal=m.principal AND r.active=1) AS reviewer FROM member_sessions s JOIN studio_members m ON m.principal=s.principal WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1",
    )
      .bind(digest)
      .first();
    return response(200, {
      signedIn: !!member,
      owner: member?.owner === 1,
      editor: member?.editor === 1,
      manager: member?.manager === 1,
      reviewer: member?.reviewer === 1,
    });
  }
  if (action !== "exchange" || (!env.IDENTITY && !env.AUTH_REF))
    return reject(403, "Studio sign-in unavailable.");
  const verified = env.AUTH_REF
    ? await supabaseIdentity(req, env)
    : await env.IDENTITY!.fetch("https://identity.internal/session", {
        headers: { cookie: req.headers.get("cookie") || "" },
        redirect: "manual",
      });
  if (verified.status !== 200)
    return reject(403, "Sign in with your studio account first.");
  const identity = (await verified.json()) as {
    principal: string;
    mfa: boolean;
    expires: number;
  };
  const ttl = Math.min(900, identity.expires - Math.floor(Date.now() / 1000));
  if (
    !valid(identity.principal, 1, 200) ||
    identity.mfa !== true ||
    !Number.isSafeInteger(identity.expires) ||
    ttl < 1
  )
    return reject(403, "Studio verification required.");
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const [, created] = await env.DB.batch([
    env.DB.prepare(
      "DELETE FROM member_sessions WHERE digest=? OR expires<=unixepoch()",
    ).bind(digest),
    env.DB.prepare(
      "INSERT INTO member_sessions SELECT ?,principal,unixepoch()+? FROM studio_members WHERE principal=? AND active=1 RETURNING principal",
    ).bind(await hash(token), ttl, identity.principal),
    env.DB.prepare(
      "INSERT INTO identity_events(principal,actor,operation) SELECT principal,principal,'mfa_exchange' FROM member_sessions WHERE digest=?",
    ).bind(await hash(token)),
  ]);
  return created.results.length
    ? cookie(token, ttl)
    : reject(403, "Membership required.");
}
async function review(req: Request, env: Env) {
  if (
    req.method !== "POST" ||
    !origins.has(req.headers.get("origin") || "") ||
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return reject(403, "Review access required.");
  const token = req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-review=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token) return reject(403, "Review access required.");
  const digest = await hash(token);
  const grant =
    "SELECT s.principal FROM member_sessions s JOIN studio_members m ON m.principal=s.principal AND m.active=1 JOIN academy_reviewers r ON r.principal=s.principal WHERE s.digest=? AND s.expires>unixepoch() AND r.active=1";
  if (!(await env.DB.prepare(grant).bind(digest).first()))
    return reject(403, "Review access required.");
  const input = await bodyOf(req);
  const eligible =
    "i.service='contact' AND i.details GLOB 'Academy review request — *'";
  if (input?.action === "list") {
    const [rows] = await env.DB.batch([
      env.DB.prepare(
        `SELECT i.receipt,i.details,i.received_at,e.decision,e.reasoning,coalesce(e.version,0) AS version FROM inquiries i LEFT JOIN review_events e ON e.inquiry=i.id AND e.version=(SELECT max(version) FROM review_events WHERE inquiry=i.id) WHERE ${eligible} AND EXISTS (${grant}) ORDER BY e.version IS NOT NULL,i.received_at DESC LIMIT 50`,
      ).bind(digest),
    ]);
    return response(200, { items: rows.results });
  }
  if (
    input?.action !== "decide" ||
    !valid(input.receipt, 15, 15) ||
    !Number.isSafeInteger(input.version) ||
    input.version < 0 ||
    !["revision", "recognized"].includes(input.decision) ||
    !valid(input.reasoning, 10, 1000)
  )
    return reject(400, "Provide a decision and supporting observations.");
  const saved = await env.DB.prepare(
    `INSERT INTO review_events(inquiry,version,reviewer,decision,reasoning)
 SELECT i.id,?,auth.principal,?,? FROM inquiries i CROSS JOIN (${grant}) auth
 WHERE i.receipt=? AND ${eligible} AND (SELECT coalesce(max(version),0) FROM review_events WHERE inquiry=i.id)=?
 ON CONFLICT DO NOTHING RETURNING version`,
  )
    .bind(
      input.version + 1,
      input.decision,
      input.reasoning.trim(),
      digest,
      input.receipt,
      input.version,
    )
    .first();
  return saved
    ? response(200, { version: saved.version })
    : reject(409, "Reload the queue before reviewing again.");
}
async function media(req: Request, env: Env) {
  if (req.method !== "POST" || !origins.has(req.headers.get("origin") || ""))
    return reject(403, "Sign in required.");
  const token = req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-review=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token) return reject(403, "Sign in required.");
  const digest = await hash(token);
  const owner =
    "SELECT m.principal FROM member_sessions s JOIN studio_members m ON m.principal=s.principal WHERE s.digest=? AND s.expires>unixepoch() AND m.active=1";
  const user = await env.DB.prepare(owner).bind(digest).first();
  if (!user) return reject(403, "Sign in required.");
  const bucket = env.MEDIA;
  if (!bucket) return reject(503, "Private storage is unavailable.");
  const principal = String(user.principal);
  const clips = async () => {
    const [rows] = await env.DB.batch([
      env.DB.prepare(
        `SELECT title,mime,bytes,checksum FROM private_clips WHERE owner=(${owner}) ORDER BY created DESC`,
      ).bind(digest),
    ]);
    return response(200, { items: rows.results });
  };
  const clipKey = async (sum: string) =>
    "clips/" + (await hash(principal)) + "/" + sum;
  const type = req.headers.get("content-type") || "";
  if (type.startsWith("multipart/form-data;")) {
    const size = Number(req.headers.get("content-length"));
    if (!req.body || size > 14 * 1024 * 1024)
      return reject(413, "Use a smaller file.");
    const reader = req.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let count = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > 14 * 1024 * 1024) {
        await reader.cancel();
        return reject(413, "Use a smaller file.");
      }
      chunks.push(value.slice());
    }
    const form = await new Response(new Blob(chunks), {
      headers: { "Content-Type": type },
    }).formData();
    if (form.has("part") || form.has("manifest")) {
      const base = "temporary/" + (await hash(principal)) + "/";
      const part = form.get("part");
      if (part) {
        if (typeof part === "string" || !part.size || part.size > 1048576)
          return reject(413, "Invalid part.");
        const bytes = new Uint8Array(await part.arrayBuffer());
        const key = Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
          (b) => b.toString(16).padStart(2, "0"),
        ).join("");
        await bucket.put(base + key, bytes, {
          onlyIf: { etagDoesNotMatch: "*" },
        });
        return response(200, { key });
      }
      const parts = String(form.get("manifest")).split(",");
      if (parts.length > 12 || parts.some((k) => !/^[a-f0-9]{64}$/.test(k)))
        return reject(400, "Invalid parts.");
      const blobs = [];
      for (const k of parts) {
        const obj = await bucket.get(base + k);
        if (!obj) return reject(409, "Resume this upload.");
        blobs.push(await new Response(obj.body).blob());
      }
      form.set(
        form.get("kind") === "clip" ? "clip" : "original",
        new Blob(blobs, { type: String(form.get("mime")) }),
        "master",
      );
    }
    const title = form.get("title"),
      alt = form.get("alt");
    if (form.get("kind") === "clip") {
      const file = form.get("clip");
      if (
        !valid(title, 1, 120) ||
        !file ||
        typeof file === "string" ||
        file.size < 12
      )
        return reject(400, "Choose a clip and title.");
      if (file.size > 12582912) return reject(413, "Clip exceeds 12 MiB.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const four = (i: number) => String.fromCharCode(...bytes.slice(i, i + 4));
      const mime = file.type;
      const validClip =
        ((mime === "audio/wav" || mime === "audio/x-wav") &&
          four(0) === "RIFF" &&
          four(8) === "WAVE") ||
        (mime === "audio/mpeg" &&
          (four(0).startsWith("ID3") ||
            (bytes[0] === 255 && (bytes[1] & 224) === 224))) ||
        ((mime === "video/mp4" || mime === "audio/mp4") &&
          four(4) === "ftyp") ||
        ((mime === "video/webm" || mime === "audio/webm") &&
          new DataView(bytes.buffer).getUint32(0) === 0x1a45dfa3);
      if (!validClip) return reject(415, "Unsupported clip format.");
      const sum = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      if (form.get("checksum") !== sum)
        return reject(400, "Clip verification failed.");
      await bucket.put(await clipKey(sum), bytes, {
        onlyIf: { etagDoesNotMatch: "*" },
      });
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO private_clips(owner,checksum,title,mime,bytes) SELECT principal,?,?,?,? FROM (${owner}) WHERE principal=? ON CONFLICT DO NOTHING`,
        ).bind(sum, title.trim(), mime, bytes.length, digest, principal),
      ]);
      return clips();
    }
    if (
      !valid(title, 1, 120) ||
      !valid(alt, 1, 500) ||
      hasPictogram(title) ||
      hasPictogram(alt)
    )
      return reject(400, "Add a title and image description.");
    const objects = [];
    for (const [key, limit] of [
      ["original", 12582912],
      ["preview", 1048576],
      ["thumbnail", 131072],
    ] as const) {
      const file = form.get(key);
      if (!file || typeof file === "string" || !file.size || file.size > limit)
        return reject(413, "Check the photo size.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const jpeg =
        bytes[0] === 255 &&
        bytes[1] === 216 &&
        bytes[2] === 255 &&
        bytes.at(-2) === 255 &&
        bytes.at(-1) === 217;
      const png = [137, 80, 78, 71, 13, 10, 26, 10].every(
        (n, i) => bytes[i] === n,
      );
      if (
        !(jpeg && file.type === "image/jpeg") &&
        !(key === "original" && png && file.type === "image/png")
      )
        return reject(415, "Unsupported photo.");
      objects.push({ key, bytes });
    }
    const checksum = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", objects[0].bytes)),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
    if (checksum !== form.get("checksum"))
      return reject(400, "File check failed.");
    const prefix = "private/" + (await hash(principal)) + "/" + checksum + "/";
    for (const obj of objects)
      await bucket.put(prefix + obj.key, obj.bytes, {
        onlyIf: { etagDoesNotMatch: "*" },
      });
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO photo_drafts(owner,checksum,title,alt,bytes,object_prefix) SELECT principal,?,?,?,?,? FROM (${owner}) WHERE principal=? ON CONFLICT DO NOTHING`,
      ).bind(
        checksum,
        title.trim(),
        alt.trim(),
        objects[0].bytes.length,
        prefix,
        digest,
        principal,
      ),
    ]);
  } else if (type === "application/json") {
    const data = await bodyOf(req);
    if (data?.action === "parts") {
      if (
        !Array.isArray(data.keys) ||
        data.keys.length > 12 ||
        data.keys.some(
          (k: unknown) => typeof k !== "string" || !/^[a-f0-9]{64}$/.test(k),
        )
      )
        return reject(400, "Invalid parts.");
      const base = "temporary/" + (await hash(principal)) + "/",
        have = [];
      for (const k of data.keys) {
        const o = await bucket.get(base + k);
        if (o) {
          await o.body.cancel();
          have.push(k);
        }
      }
      return response(200, { have });
    }
    if (data?.action === "clips") return clips();
    if (data?.action === "playClip") {
      if (!valid(data.checksum, 64, 64)) return reject(400, "Invalid clip.");
      const row = await env.DB.prepare(
        `SELECT mime FROM private_clips WHERE owner=(${owner}) AND checksum=?`,
      )
        .bind(digest, data.checksum)
        .first();
      const file = row && (await bucket.get(await clipKey(data.checksum)));
      if (!file) return reject(404, "Clip unavailable.");
      return new Response(file.body, {
        headers: {
          "Content-Type": String(row.mime),
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (
      [
        "queue",
        "release",
        "inspect",
        "hold",
        "approved",
        "staged",
        "rollback",
        "history",
      ].includes(data?.action)
    ) {
      const grant = `SELECT principal FROM photo_editors WHERE active=1 AND principal=(${owner})`;
      if (!(await env.DB.prepare(grant).bind(digest).first()))
        return reject(403, "Editor access required.");
      const scope = `SELECT * FROM editorial_queue WHERE owner<>(${grant}) AND EXISTS (${grant})`;
      if (data.action !== "queue") {
        if (!valid(data.id, 36, 36)) return reject(400, "Invalid request.");
        if (data.action === "release") {
          if (env.PREVIEW_RELEASES !== "enabled")
            return reject(403, "Release environment disabled.");
          const saved = await env.DB.prepare(
            `INSERT INTO releases(request_id,version,editor) SELECT id,version,? FROM (${scope}) WHERE id=? AND version=? AND decision='staged' ON CONFLICT DO NOTHING RETURNING version`,
          )
            .bind(principal, digest, digest, data.id, data.version)
            .first();
          if (!saved) return reject(409, "Refresh the staged revision.");
          data.action = "queue";
        }
        if (data.action !== "queue") {
          if (data.action === "inspect") {
            const row = await env.DB.prepare(
              `SELECT object_prefix FROM (${scope}) WHERE id=?`,
            )
              .bind(digest, digest, data.id)
              .first();
            const file =
              row && (await bucket.get(String(row.object_prefix) + "preview"));
            if (!file) return reject(404, "Preview unavailable.");
            return new Response(file.body, {
              headers: {
                "Content-Type": "image/jpeg",
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
              },
            });
          }
          if (data.action === "history") {
            const [events] = await env.DB.batch([
              env.DB.prepare(
                `SELECT version,decision,score,evidence,recorded FROM photo_decisions WHERE request_id=? AND request_id IN (SELECT id FROM (${scope})) ORDER BY version DESC`,
              ).bind(data.id, digest, digest),
            ]);
            return response(200, { events: events.results });
          }
          const { action, id, version, score, evidence, placement, position } =
            data;
          if (!Number.isSafeInteger(version) || version < 0)
            return reject(400, "Invalid revision.");
          const move = action === "staged" || action === "rollback";
          if (
            !move &&
            (!Number.isInteger(score) ||
              score < 0 ||
              score > 100 ||
              !valid(evidence, 10, 900) ||
              !["Gallery", "Featured work"].includes(placement) ||
              !Number.isInteger(position) ||
              position < 1 ||
              position > 999)
          )
            return reject(400, "Check the review fields.");
          if (
            action === "approved" &&
            (data.rights !== true ||
              data.consent !== true ||
              data.original !== true ||
              data.unique !== true)
          )
            return reject(400, "Confirm all clearances before approval.");
          const allowed =
            action === "staged"
              ? "decision='approved' AND NOT EXISTS(SELECT 1 FROM editorial_queue x WHERE x.decision='staged' AND (x.checksum=q.checksum OR (x.placement=q.placement AND x.position=q.position)))"
              : action === "rollback"
                ? "decision='staged'"
                : "decision<>'staged'";
          const stmt = env.DB
            .prepare(`INSERT INTO photo_decisions(request_id,version,editor,decision,score,evidence,placement,position)
 SELECT id,version+1,?, ?,${move ? "score,evidence,placement,position" : "?,?,?,?"} FROM (${scope}) q WHERE id=? AND version=? AND ${allowed} ON CONFLICT DO NOTHING RETURNING version`);
          const saved = await stmt
            .bind(
              principal,
              action,
              ...(move ? [] : [score, evidence.trim(), placement, position]),
              digest,
              digest,
              id,
              version,
            )
            .first();
          if (!saved)
            return reject(
              409,
              "Refresh and check the revision, placement and duplicate photos.",
            );
        }
      }
      const [queue] = await env.DB.batch([
        env.DB.prepare(
          `SELECT EXISTS(SELECT 1 FROM releases WHERE request_id=q.id AND version=q.version) AS released,id,title,alt,version,decision,score,evidence,placement,position FROM (${scope}) q ORDER BY placement,position,opened DESC`,
        ).bind(digest, digest),
      ]);
      return response(200, {
        items: queue.results,
        publishing: env.PREVIEW_RELEASES === "enabled",
      });
    }
    if (data?.action === "request" || data?.action === "withdraw") {
      if (!valid(data.checksum, 64, 64)) return reject(400, "Invalid photo.");
      const request = data.action === "request";
      const [changed] = await env.DB.batch([
        env.DB.prepare(
          `UPDATE photo_drafts SET state=? WHERE owner=(${owner}) AND checksum=? AND state=? RETURNING checksum`,
        ).bind(
          request ? "requested" : "draft",
          digest,
          data.checksum,
          request ? "draft" : "requested",
        ),
        request
          ? env.DB.prepare(
              `INSERT OR IGNORE INTO photo_requests(id,owner,checksum) SELECT ?,owner,checksum FROM photo_drafts WHERE owner=(${owner}) AND checksum=? AND state='requested'`,
            ).bind(crypto.randomUUID(), digest, data.checksum)
          : env.DB.prepare(
              `UPDATE photo_requests SET closed=unixepoch() WHERE owner=(${owner}) AND checksum=? AND closed IS NULL`,
            ).bind(digest, data.checksum),
      ]);
      if (!changed.results.length) return reject(409, "Refresh your drafts.");
    } else if (data?.action === "preview") {
      if (!valid(data.checksum, 64, 64)) return reject(400, "Invalid photo.");
      const row = await env.DB.prepare(
        `SELECT object_prefix FROM photo_drafts WHERE owner=(${owner}) AND checksum=?`,
      )
        .bind(digest, data.checksum)
        .first();
      const obj =
        row && (await bucket.get(String(row.object_prefix) + "preview"));
      if (!obj) return reject(404, "Preview unavailable.");
      return new Response(obj.body, {
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } else if (data?.action !== "list") return reject(400, "Unknown action.");
  } else return reject(415, "Unsupported format.");
  const [rows] = await env.DB.batch([
    env.DB.prepare(
      `SELECT checksum,title,alt,state,bytes,(SELECT decision FROM editorial_queue q WHERE q.owner=photo_drafts.owner AND q.checksum=photo_drafts.checksum) AS decision FROM photo_drafts WHERE owner=(${owner}) ORDER BY created DESC`,
    ).bind(digest),
  ]);
  return response(200, { items: rows.results });
}
async function handle(req: Request, env: Env) {
  const route = new URL(req.url).pathname;
  if (route === "/api/square") return webhook(req, env);
  if (route === "/api/catalog") return publicCatalog(req, env);
  if (route === "/api/availability") return publicAvailability(req, env);
  if (route === "/api/quote") {
    if (req.method !== "POST") return reject(405, "Use POST.");
    if (
      req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
    )
      return reject(415, "Use JSON.");
    return publicQuote(env, await bodyOf(req));
  }
  if (route === "/api/releases") return published(req, env);
  if(route==="/api/media" && req.headers.has("X-Order"))return origins.has(req.headers.get("origin")||"")?orderFile(req,env,hash):reject(403,"Access denied.");
  if (route === "/api/media") return media(req, env);
  if (route === "/api/session") return studioSession(req, env);
  if (route === "/api/reviews") return review(req, env);
  if (route === "/api/health" && req.method === "GET") {
    await env.DB.prepare("SELECT id FROM inquiries WHERE 0").first();
    return response(200, { ok: true });
  }
  if (route !== "/api/intake") return reject(404, "Unknown route.");
  if (req.method !== "POST")
    return reject(405, "Submit an inquiry using POST.");
  if (!origins.has(req.headers.get("origin") || ""))
    return reject(403, "Please submit from intervised.com.");
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return reject(415, "Please enable JavaScript to submit.");
  if (
    env.LIMIT &&
    !(
      await env.LIMIT.limit({
        key: req.headers.get("CF-Connecting-IP") || "unknown",
      })
    ).success
  )
    return reject(429, "Too many requests. Please try again in a minute.");
  const data = await bodyOf(req);
  if (!data || typeof data !== "object" || Array.isArray(data) || data.website)
    return reject(400, "Invalid submission.");
  const {
    id,
    slug,
    revision,
    name,
    email,
    details,
    schedule = "",
    timing = "",
    budget = "",
  } = data;
  if (!valid(id, 32, 32) || !/^[0-9a-f]{32}$/.test(id))
    return reject(400, "Please reload this page and retry.");
  const service = catalog.find((s) => s.slug === slug);
  if (!service && slug !== "custom" && slug !== "contact")
    return reject(400, "Choose an available service.");
  if (revision !== (service?.revision ?? 0))
    return reject(
      409,
      "The service changed. Please refresh and review the latest details.",
    );
  if (
    !valid(name, 1, 100) ||
    /[\r\n]/.test(name) ||
    !valid(email, 3, 254) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    return reject(400, "Please enter your name and a valid email address.");
  if (!valid(details, 10, 3000))
    return reject(
      400,
      "Please include between 10 and 3,000 characters of detail.",
    );
  const session = service?.model === "session",
    custom = slug === "custom";
  if (
    !valid(schedule, session ? 1 : 0, session ? 140 : 0) ||
    !valid(timing, 0, custom ? 100 : 0) ||
    !valid(budget, 0, custom ? 100 : 0)
  )
    return reject(400, "Please check your scheduling and budget details.");
  const record = [
    slug,
    revision,
    name.trim(),
    email.trim(),
    details.trim(),
    schedule.trim() || null,
    budget.trim() || null,
    timing.trim() || null,
  ];
  const digest = await hash(JSON.stringify(record));
  const receipt =
    "IV-" + crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const write = env.DB.prepare(
    "INSERT INTO inquiries(id,digest,receipt,service,revision,name,email,details,schedule,budget,timing) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
  ).bind(id, digest, receipt, ...record);
  const read = env.DB.prepare(
    "SELECT receipt,digest FROM inquiries WHERE id=?",
  ).bind(id);
  const [, result] = await env.DB.batch([write, read]);
  const saved = result.results[0];
  if (saved.digest !== digest)
    return reject(
      409,
      "A different message has already used this reference. Reload before sending a new request.",
    );
  return response(200, { receipt: saved.receipt });
}
export default {
  async fetch(req: Request, env: Env) {
    try {
      return await handle(req, env);
    } catch {
      return reject(
        503,
        "We couldn’t confirm your request. Please retry or email us.",
      );
    }
  },
};
