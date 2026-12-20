import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

test("Private review authorization and stale writes", async (t) => {
  const mf = new Miniflare({
    modules: true,
    bindings: { PREVIEW_RELEASES: "enabled" },
    r2Buckets: ["MEDIA", "RESTORE"],
    serviceBindings: {
      IDENTITY: async (req: { headers: { get(key: string): string | null } }) =>
        new Response(
          JSON.stringify({
            principal: "tester",
            mfa: req.headers.get("cookie") === "upstream=verified",
            expires: Math.floor(Date.now() / 1000) + 600,
          }),
        ),
    },
    compatibilityDate: "2026-06-01",
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
  });
  t.after(() => mf.dispose());
  const db = await mf.getD1Database("DB");
  await db.batch(
    readFileSync("cloudflare/inquiries.sql", "utf8")
      .split(";")
      .filter((s) => s.trim())
      .map((s) => db.prepare(s)),
  );
  const base = "https://www.intervised.com";
  const payload = {
    id: crypto.randomUUID().replaceAll("-", ""),
    slug: "custom",
    revision: 0,
    name: "Fixture",
    email: "fixture@example.invalid",
    details: "A non-production test.",
  };
  const post = (patch: object = {}, origin = base) =>
    mf.dispatchFetch(base + "/api/intake", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, ...patch }),
    });
  const result = await post({
    slug: "contact",
    details: "Academy review request — Web / Test a layout",
  });
  const { receipt } = (await result.json()) as { receipt: string };
  await post({ slug: "contact", id: crypto.randomUUID().replaceAll("-", "") });
  let token = "a".repeat(64);
  const session = (action: string, cookie: string) =>
    mf.dispatchFetch(base + "/api/session", {
      method: "POST",
      headers: { origin: base, cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
  const list = { action: "list" };
  const review = (body: object, cookie = token, origin = base) =>
    mf.dispatchFetch(base + "/api/reviews", {
      method: "POST",
      headers: {
        origin,
        cookie: "__Host-review=" + cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  assert.equal((await review(list)).status, 403);
  assert.equal((await session("exchange", "upstream=verified")).status, 403);
  await db.prepare("INSERT INTO studio_members VALUES ('tester',1)").run();
  assert.equal((await session("exchange", "upstream=unverified")).status, 403);
  const login = await session("exchange", "upstream=verified");
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie")!;
  assert.match(cookie, /Secure; HttpOnly; SameSite=Strict/);
  token = cookie.split(";")[0].split("=")[1];
  const media = async (body: object, cookie = token) => {
    const encoded = new Response(
      body instanceof FormData ? body : JSON.stringify(body),
    );
    return mf.dispatchFetch(base + "/api/media", {
      method: "POST",
      headers: {
        origin: base,
        cookie: "__Host-review=" + cookie,
        ...(body instanceof FormData
          ? { "Content-Type": encoded.headers.get("content-type")! }
          : { "content-type": "application/json" }),
      },
      body: Buffer.from(await encoded.arrayBuffer()),
    });
  };
  const jpg = Buffer.from([255, 216, 255, 224, 0, 2, 255, 217]);
  const checksum = Buffer.from(
    await crypto.subtle.digest("SHA-256", jpg),
  ).toString("hex");
  const part = new FormData();
  part.set("part", new Blob([new Uint8Array(jpg)]));
  assert.deepEqual(await (await media(part)).json(), { key: checksum });
  const probe = () => media({ action: "parts", keys: [checksum] });
  assert.deepEqual(await (await probe()).json(), { have: [checksum] });
  const photo = new FormData();
  for (const k of ["original", "thumbnail", "preview"])
    photo.set(k, new Blob([jpg], { type: "image/jpeg" }), k + ".jpg");
  photo.set("title", "Test");
  photo.set("alt", "Test image");
  photo.set("checksum", checksum);
  assert.equal((await media(photo, "b".repeat(64))).status, 403);
  for (let i = 0; i < 2; i++) {
    if (i === 1) {
      photo.delete("original");
      photo.set("manifest", checksum);
      photo.set("mime", "image/jpeg");
    }
    const uploaded = await media(photo);
    assert.equal(uploaded.status, 200, await uploaded.clone().text());
    assert.equal(
      ((await uploaded.json()) as { items: object[] }).items.length,
      1,
    );
  }
  const storage = (await mf.getR2Bucket("MEDIA")) as unknown as {
    list(): Promise<{ objects: { key: string }[] }>;
    get(key: string): Promise<Blob>;
  };
  const objects = (await storage.list()).objects.filter((o) =>
    o.key.startsWith("private/"),
  );
  assert.equal(objects.length, 3);
  const master = await storage.get(
    objects.find((o) => o.key.endsWith("/original"))!.key,
  );
  assert.deepEqual(Buffer.from(await master!.arrayBuffer()), jpg);
  assert.equal((await media({ action: "preview", checksum })).status, 200);
  assert.equal((await media({ action: "request", checksum })).status, 200);
  const listPhotos = { action: "queue" };
  assert.equal((await media(listPhotos)).status, 403);
  await db.prepare("INSERT INTO photo_editors VALUES ('tester',1)").run();
  assert.deepEqual(await (await media(listPhotos)).json(), {
    items: [],
    publishing: true,
  });
  await db.prepare("INSERT INTO studio_members VALUES ('editor',1)").run();
  await db.prepare("INSERT INTO photo_editors VALUES ('editor',1)").run();
  const switchUser = (id: string) =>
    db.prepare("UPDATE member_sessions SET principal=?").bind(id).run();
  await switchUser("editor");
  assert.deepEqual(await (await probe()).json(), { have: [] });
  const queuePhotos = async () =>
    (
      (await (await media(listPhotos)).json()) as {
        items: { id: string; decision: string }[];
      }
    ).items;
  const id = (await queuePhotos())[0].id;
  const draft = {
    id,
    action: "approved",
    version: 0,
    score: 88,
    evidence: "Original and usage verified",
    position: 1,
    placement: "Gallery",
    rights: true,
    consent: true,
    unique: true,
    original: true,
  };
  const status = async (data: object) => (await media(data)).status;
  assert.equal(await status({ id, action: "inspect" }), 200);
  assert.equal(await status({ ...draft, score: 101 }), 400);
  for (const k of ["rights", "consent", "unique", "original"])
    assert.equal(await status({ ...draft, [k]: false }), 400);
  assert.equal(await status({ ...draft, action: "staged" }), 409);
  assert.equal(await status(draft), 200);
  assert.equal(await status(draft), 409);
  assert.equal(await status({ id, action: "staged", version: 1 }), 200);
  const released = () => mf.dispatchFetch(base + "/api/releases?image=" + id);
  assert.equal((await released()).status, 404);
  assert.equal(await status({ id, action: "release", version: 2 }), 200);
  assert.equal((await released()).status, 200);
  assert.equal(await status({ id, action: "rollback", version: 2 }), 200);
  assert.equal((await released()).status, 404);
  assert.equal(await status({ ...draft, score: 95, version: 3 }), 200);
  assert.equal(await status({ id, action: "staged", version: 4 }), 200);
  assert.equal((await queuePhotos())[0].decision, "staged");
  assert.equal(
    (
      (await (await media({ action: "history", id })).json()) as {
        events: object[];
      }
    ).events.length,
    5,
  );
  await switchUser("tester");
  assert.equal(await status({ action: "withdraw", checksum }), 200);
  await switchUser("editor");
  assert.equal(await status({ id, action: "inspect" }), 404);
  assert.equal((await queuePhotos()).length, 0);
  await switchUser("tester");
  assert.equal(await status({ action: "request", checksum }), 200);
  await switchUser("editor");
  assert.equal((await queuePhotos())[0].decision, "pending");
  await switchUser("tester");
  const wave = Buffer.alloc(844);
  wave.write("RIFF");
  wave.writeUInt32LE(836, 4);
  wave.write("WAVEfmt ", 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(8000, 24);
  wave.writeUInt32LE(8000, 28);
  wave.writeUInt16LE(1, 32);
  wave.writeUInt16LE(8, 34);
  wave.write("data", 36);
  wave.writeUInt32LE(800, 40);
  for (const [mime, bytes] of [
    ["audio/wav", wave],
    ["video/mp4", readFileSync("public/proof/black-boy-band.mp4")],
  ] as const) {
    const clip = new FormData();
    clip.set("title", "Sample");
    clip.set("kind", "clip");
    const sum = Buffer.from(
      await crypto.subtle.digest("SHA-256", new Uint8Array(bytes)),
    ).toString("hex");
    clip.set("checksum", sum);
    clip.set(
      "clip",
      new Blob([new Uint8Array(bytes)], { type: "audio/mpeg" }),
      "bad.mp3",
    );
    assert.equal((await media(clip)).status, 415);
    clip.set(
      "clip",
      new Blob([new Uint8Array(bytes)], { type: mime }),
      "sample",
    );
    for (let i = 0; i < 2; i++) assert.equal((await media(clip)).status, 200);
    const getClip = { action: "playClip", checksum: sum };
    const played = await media(getClip);
    assert.equal(played.headers.get("content-type"), mime);
    assert.deepEqual(Buffer.from(await played.arrayBuffer()), bytes);
    await switchUser("editor");
    assert.equal((await media(getClip)).status, 404);
    assert.deepEqual(await (await media({ action: "clips" })).json(), {
      items: [],
    });
    await switchUser("tester");
  }
  assert.equal(
    ((await (await media({ action: "clips" })).json()) as { items: object[] })
      .items.length,
    2,
  );
  assert.equal((await media({ action: "withdraw", checksum })).status, 200);
  photo.set("checksum", "0".repeat(64));
  assert.equal((await media(photo)).status, 400);
  await db.prepare("INSERT INTO studio_members VALUES ('second',1)").run();
  await db.prepare("UPDATE member_sessions SET principal='second'").run();
  assert.equal((await media({ action: "preview", checksum })).status, 404);
  assert.deepEqual(await (await media({ action: "list" })).json(), {
    items: [],
  });
  await db.prepare("UPDATE member_sessions SET principal='tester'").run();
  const workspace = (data: object) =>
    mf.dispatchFetch(base + "/api/session", {
      method: "POST",
      headers: {
        origin: base,
        cookie: "__Host-review=" + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });
  await db.prepare("INSERT INTO studio_members VALUES ('other',1)").run();
  await db
    .prepare(
      "INSERT INTO workspace_items VALUES ('a','tester','Assignments','Mix','Audio','Assigned'),('b','other','Assignments','Hidden','Private','Assigned'),('c','tester','Capabilities','Editing','Cut',NULL)",
    )
    .run();
  const read = { action: "workspace", principal: "other" };
  const rows = (await (await workspace(read)).json()) as {
    items: { id: string }[];
  };
  assert.deepEqual(
    rows.items.map((i) => i.id),
    ["c", "a"],
  );
  const advance = { action: "advance", id: "a", progress: "Assigned" };
  for (const id of ["b", "c"])
    assert.equal((await workspace({ ...advance, id })).status, 409);
  assert.equal((await workspace(advance)).status, 200);
  assert.equal((await workspace(advance)).status, 409);
  assert.equal(
    (await workspace({ ...advance, progress: "In progress" })).status,
    200,
  );
  assert.equal(
    (
      await db
        .prepare("SELECT progress FROM workspace_items WHERE id='a'")
        .first()
    )?.progress,
    "Ready for review",
  );
  assert.equal((await review(list)).status, 403);
  await db.prepare("INSERT INTO academy_reviewers VALUES ('tester',1)").run();
  const assign = {
    action: "assign",
    id: crypto.randomUUID(),
    label: "Member B",
    title: "Review mix",
    details: "Listen on headphones",
  };
  assert.equal((await workspace(assign)).status, 403);
  await db
    .prepare(
      "INSERT INTO assignment_grants VALUES ('tester','other','Member B')",
    )
    .run();
  assert.equal((await workspace({ ...assign, label: "Unknown" })).status, 409);
  const created = await workspace(assign);
  assert.equal(created.status, 200);
  const queueData = (await created.json()) as { tasks: { title: string }[] };
  assert.deepEqual(
    queueData.tasks.map((t) => t.title),
    ["Review mix"],
  );
  assert.equal((await workspace(assign)).status, 409);
  assert.equal(
    (
      await db
        .prepare(
          "SELECT principal FROM workspace_items WHERE title='Review mix'",
        )
        .first()
    )?.principal,
    "other",
  );
  await db.prepare("DELETE FROM assignment_grants").run();
  await switchUser("other");
  assert.equal(
    (
      await workspace({
        action: "advance",
        id: "task-" + assign.id,
        progress: "Assigned",
      })
    ).status,
    409,
  );
  assert.ok(
    !(await (await workspace({ action: "workspace" })).text()).includes(
      "Review mix",
    ),
  );
  await switchUser("tester");
  assert.equal((await workspace({ action: "team" })).status, 403);
  assert.equal((await review(list, "b".repeat(64))).status, 403);
  assert.equal((await review(list, token, "https://example.org")).status, 403);
  const queue = (await (await review(list)).json()) as { items: object[] };
  assert.equal(queue.items.length, 1);
  assert.ok(!JSON.stringify(queue).includes(payload.email));
  const action = {
    action: "decide",
    receipt,
    version: 0,
    decision: "revision",
    reasoning: "Missing mobile test evidence",
  };
  assert.equal((await review(action)).status, 200);
  assert.equal((await review(action)).status, 409);
  assert.equal(
    (
      await review({
        ...action,
        version: 1,
        decision: "recognized",
        reasoning: "Keyboard path verified at 320px",
      })
    ).status,
    200,
  );
  assert.equal(
    (await db.prepare("SELECT count(*) n FROM review_events").first())?.n,
    2,
  );
  await db.prepare("UPDATE academy_reviewers SET active=0").run();
  assert.equal((await review(list)).status, 403);
  assert.equal((await review({ ...action, version: 2 })).status, 403);
  await db.prepare("UPDATE academy_reviewers SET active=1").run();
  const control = (operation: string, patch: object = {}) =>
    workspace({ action: "owner", operation, ...patch });
  assert.equal((await control("load")).status, 403);
  await db.prepare("INSERT INTO studio_owners VALUES ('tester',1)").run();
  const cms = (step: string, version: number, body = "new") =>
    control("content", {
      slug: "demo",
      step,
      version,
      body,
      kind: "Post",
      title: "Example",
      clearance: "confirmed",
    });
  const feed = async () =>
    (
      (await (await mf.dispatchFetch(base + "/api/releases")).json()) as {
        posts: { body: string }[];
      }
    ).posts;
  assert.equal((await cms("draft", 0, "first")).status, 200);
  assert.deepEqual(await feed(), []);
  assert.equal((await cms("publish", 1)).status, 200);
  assert.equal((await cms("publish", 1)).status, 409);
  assert.equal((await cms("draft", 2)).status, 200);
  assert.equal((await feed())[0].body, "first");
  assert.equal((await cms("publish", 3)).status, 200);
  assert.equal((await feed())[0].body, "new");
  assert.equal((await cms("rollback", 4)).status, 200);
  assert.equal((await feed())[0].body, "first");
  const loaded = await control("load");
  assert.equal(loaded.status, 200);
  const dashboard = (await loaded.json()) as { messages: { id: string }[] };
  assert.equal(dashboard.messages.length, 1);
  assert.equal((await control("readInquiry", { id: receipt })).status, 404);
  const contactId = dashboard.messages[0].id;
  assert.equal((await control("readInquiry", { id: contactId })).status, 200);
  const mark = { id: contactId, version: 0, value: "reviewing" };
  assert.equal((await control("inquiry", mark)).status, 200);
  assert.equal((await control("inquiry", mark)).status, 409);
  const access = { id: "other", version: 0, value: true, label: "Mix team" };
  assert.equal((await control("teamAccess", access)).status, 200);
  const project = {
    id: crypto.randomUUID(),
    version: 0,
    title: "Live session",
    details: "Mix three tracks",
    label: "Mix team",
  };
  assert.equal((await control("project", project)).status, 200);
  assert.equal((await control("project", project)).status, 409);
  const phase = { id: "project-" + project.id, version: 1, value: "Delivered" };
  assert.equal((await control("phase", phase)).status, 200);
  assert.equal((await control("phase", phase)).status, 409);
  await switchUser("other");
  assert.equal((await control("load")).status, 403);
  assert.match(await (await workspace(read)).text(), /Delivered/);
  await switchUser("tester");
  assert.equal(
    (await control("teamAccess", { ...access, value: false, version: 1 }))
      .status,
    200,
  );
  assert.equal(
    (await control("project", { ...project, id: crypto.randomUUID() })).status,
    409,
  );
  assert.equal(
    (await db.prepare("SELECT count(*) n FROM studio_events").first())?.n,
    5,
  );
  const commercial = (step: string, version: number, extra: object = {}) =>
    control("commercial", { step, receipt: contactId, version, ...extra });
  assert.equal((await commercial("load", 0)).status, 403);
  await db.prepare("INSERT INTO finance_access VALUES ('tester',1)").run();
  const quote = {
    scope: "Mix session",
    total: "150.25",
    deposit: "0",
    terms: "Refund unused hours",
  };
  assert.equal((await commercial("quote", 0, quote)).status, 200);
  assert.equal((await commercial("quote", 0, quote)).status, 409);
  assert.equal(
    (await commercial("invoice", 1, { amount: "20", due: "2027-02-01" }))
      .status,
    400,
  );
  assert.equal(
    (await commercial("accept", 1, { acceptance: "Signed revision one" }))
      .status,
    200,
  );
  assert.equal(
    (await commercial("invoice", 2, { amount: "150.25", due: "2027-02-01" }))
      .status,
    200,
  );
  const slot = {
    project: "project-" + project.id,
    start: "2027-01-01T12:00:00Z",
    end: "2027-01-01T14:00:00Z",
  };
  assert.equal((await commercial("book", 3, slot)).status, 200);
  assert.equal(
    (await commercial("deliver", 4, { delivery: "premature" })).status,
    400,
  );
  assert.equal(
    (
      await commercial("ready", 4, {
        Scope: "mix",
        Authority: "owner",
        Resources: "DAW",
        Capability: "engineering",
        Capacity: "2 hours",
        Funding: "no deposit",
      })
    ).status,
    200,
  );
  assert.equal((await commercial("startWork", 5)).status, 200);
  assert.equal(
    (await commercial("deliver", 6, { delivery: "Mix v1" })).status,
    200,
  );
  assert.equal((await commercial("sync", 7)).status, 400);
  const second = await post({
    slug: "contact",
    id: crypto.randomUUID().replaceAll("-", ""),
  });
  const secondId = ((await second.json()) as { receipt: string }).receipt;
  assert.equal(
    (await commercial("quote", 0, { ...quote, receipt: secondId })).status,
    200,
  );
  assert.equal(
    (await commercial("accept", 1, { receipt: secondId, acceptance: "Agreed" }))
      .status,
    200,
  );
  assert.equal(
    (await commercial("book", 2, { ...slot, receipt: secondId })).status,
    409,
  );
  assert.equal(
    (
      await commercial("book", 2, {
        ...slot,
        receipt: secondId,
        start: slot.end,
        end: "2027-01-01T15:00:00Z",
      })
    ).status,
    200,
  );
  const share = { client: "second", grantVersion: 0 };
  assert.equal((await commercial("grant", 7, share)).status, 200);
  const fileId = String(
    (await db
      .prepare(
        "SELECT checksum FROM private_clips WHERE owner='tester' LIMIT 1",
      )
      .first())!.checksum,
  );
  assert.equal(
    (await commercial("shareFile", 7, { checksum: fileId, note: "Review mix" }))
      .status,
    200,
  );
  const download = () =>
    workspace({ action: "file", receipt: contactId, item: 8 });
  await switchUser("other");
  assert.equal((await download()).status, 403);
  assert.deepEqual(await (await workspace({ action: "agreements" })).json(), {
    agreements: [],
  });
  await switchUser("second");
  const readClient = async () =>
    JSON.stringify(await (await workspace({ action: "agreements" })).json());
  assert.match(await readClient(), new RegExp(contactId));
  assert.equal((await download()).status, 200);
  assert.equal(
    (
      await workspace({
        action: "reply",
        version: 8,
        receipt: contactId,
        evidence: "Please revise v6",
      })
    ).status,
    200,
  );
  assert.ok(!(await readClient()).includes(fileId));
  assert.ok(!(await readClient()).includes("Signed revision one"));
  await switchUser("tester");
  assert.equal((await commercial("closeProject", 9)).status, 400);
  assert.equal(
    (await commercial("verifyDelivery", 9, { evidence: "approved playback" }))
      .status,
    200,
  );
  assert.equal((await commercial("closeProject", 10)).status, 200);
  assert.equal(
    (
      await commercial("handoff", 11, {
        artifacts: "Audio file v8",
        rights: "Internal test license",
        instructions: "Restore to an isolated directory",
        operator: "second",
      })
    ).status,
    200,
  );
  await switchUser("second");
  const restored = await download();
  const exported = new Uint8Array(await restored.arrayBuffer());
  assert.equal(
    Buffer.from(await crypto.subtle.digest("SHA-256", exported)).toString(
      "hex",
    ),
    fileId,
  );
  const isolated = (await mf.getR2Bucket("RESTORE")) as unknown as {
    put(key: string, bytes: Uint8Array): Promise<unknown>;
    get(key: string): Promise<Blob | null>;
  };
  await isolated.put("copy", exported);
  const copy = await isolated.get("copy");
  assert.deepEqual(new Uint8Array(await copy!.arrayBuffer()), exported);
  assert.equal(
    (
      await workspace({
        action: "restore",
        receipt: contactId,
        version: 12,
        evidence: "Restored v8 to isolated bucket and read bytes",
      })
    ).status,
    200,
  );
  await switchUser("tester");
  assert.equal(
    (await commercial("revoke", 13, { ...share, grantVersion: 1 })).status,
    200,
  );
  await switchUser("second");
  assert.equal(await readClient(), '{"agreements":[]}');
  assert.equal((await download()).status, 403);
  await switchUser("tester");
  await db.prepare("UPDATE studio_owners SET active=0").run();
  assert.equal((await control("load")).status, 403);
  assert.equal((await session("logout", "__Host-review=" + token)).status, 200);
  assert.equal((await workspace(read)).status, 403);
  assert.equal((await review(list)).status, 403);
});
