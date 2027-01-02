import { test, expect, type Page } from "@playwright/test";
import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { AxeBuilder } from "@axe-core/playwright";
import { series } from "../src/learningModel";
import { episodes } from "../cloudflare/episodes";
const origin = "https://www.intervised.com";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
async function fixture() {
  const mf = new Miniflare({
    modules: true,
    compatibilityDate: "2026-06-01",
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
    bindings: { AUTH_REF: "x".repeat(20), AUTH_PUBLISHABLE: "fixture" },
    outboundService: async (req: { url: string }) =>
      req.url === "https://" + "x".repeat(20) + ".supabase.co/auth/v1/user"
        ? Response.json({ id: "test-learner" })
        : new Response(null, { status: 403 }),
  });
  const db = await mf.getD1Database("DB");
  for (const file of ["inquiries", "e13"])
    await db.batch(
      readFileSync("cloudflare/" + file + ".sql", "utf8")
        .split(";")
        .filter((s) => s.trim())
        .map((q) => db.prepare(q)),
    );
  async function token(user: string) {
    const raw = randomBytes(32).toString("hex");
    await db
      .prepare("INSERT INTO learner_sessions VALUES (?,?,unixepoch()+600)")
      .bind(sha(raw), user)
      .run();
    return raw;
  }
  async function post(key: string, body: object, authorization = "") {
    const res = await mf.dispatchFetch(origin + "/api/session", {
      method: "POST",
      headers: {
        origin,
        "Content-Type": "application/json",
        authorization,
        cookie: "__Host-learner=" + key,
      },
      body: JSON.stringify({ action: "learn", ...body }),
    });
    return {
      session: res.headers
        .get("set-cookie")
        ?.match(/__Host-learner=([a-f0-9]{64})/)?.[1],
      status: res.status,
      json: (await res.json()) as Record<string, unknown>,
    };
  }
  async function connect(page: Page, key: string) {
    await page.route("**/api/session", async (route) => {
      const response = await post(
        key,
        route.request().postDataJSON(),
        route.request().headers().authorization,
      );
      if (response.session) key = response.session;
      await route.fulfill({ status: response.status, json: response.json });
    });
  }
  return { mf, post, connect, token, db };
}
test("Private content, profile separation, stale writes, expiry and logout", async () => {
  const { mf, post, token, db } = await fixture();
  try {
    const first = await token("first"),
      second = await token("second");
    expect((await post("", { op: "episode", id: "square" })).status).toBe(403);
    expect((await post(first, { action: "status" })).json.signedIn).toBe(false);
    const { scope } = (await post(first, { op: "load" })).json;
    const write = {
      scope,
      op: "save",
      revision: 0,
      library: { api: { at: 1, read: 1, seen: 3, tried: 0, updated: 42 } },
    };
    expect((await post(first, write)).status).toBe(200);
    expect((await post(first, write)).status).toBe(409);
    expect(
      (
        await post(first, {
          ...write,
          revision: 1,
          library: { api: { seen: 1000 } },
        })
      ).status,
    ).toBe(400);
    expect((await post(second, write)).status).toBe(400);
    expect((await post(second, { op: "load" })).json.library).toEqual({});
    expect((await post(first, { op: "logout" })).status).toBe(200);
    expect((await post(first, { op: "episode", id: "memory" })).status).toBe(
      403,
    );
    await db.prepare("UPDATE learner_sessions SET expires=1").run();
    expect((await post(second, { op: "episode", id: "booking" })).status).toBe(
      403,
    );
  } finally {
    await mf.dispose();
  }
});
test("Guest history, precise resume and separate practice", async ({
  page,
}) => {
  await page.goto("/academy?lesson=api");
  await page.getByRole("button", { name: "Mark read", exact: true }).click();
  await page
    .getByRole("button", { name: "Ask for the latest release" })
    .click();
  await page.getByText("Get latest release").click();
  await page.goto("/academy?view=learning");
  const row = page
    .locator("article")
    .filter({ hasText: "How apps communicate" });
  await expect(row).toContainText("1 of 6 read · 5 unread · 1 practiced");
  await page.reload();
  await page.locator(".learn-resume").click();
  await expect(page.locator(".lesson h2")).toHaveText(
    "Ask for the latest release",
  );
  await page.goto("/academy?episode=square");
  await expect(page.getByText("Create free profile")).toBeVisible();
  await expect(page.locator(".machine")).toHaveCount(0);
});
test("Sync browser profiles, merge independent marks and replay offline edits", async ({
  browser,
}) => {
  const { mf, connect, token } = await fixture();
  const a = await browser.newPage(),
    b = await browser.newPage();
  try {
    await connect(a, await token("same"));
    await connect(b, await token("same"));
    for (const p of [a, b]) {
      await p.goto("/academy?lesson=api");
      await p.waitForFunction(() =>
        performance
          .getEntriesByType("resource")
          .some((r) => r.name.endsWith("/api/session")),
      );
    }
    await a.getByRole("button", { name: "Mark read", exact: true }).click();
    await expect
      .poll(() =>
        a.evaluate(() =>
          Object.keys(localStorage).some((k) => k.includes("unsent")),
        ),
      )
      .toBe(false);
    await b.getByRole("button", { name: "Connect the two" }).click();
    await b.getByRole("button", { name: "Mark read", exact: true }).click();
    await expect(b.locator(".reading-tools")).toContainText("2 of 6");
    await b.route("**/api/session", (r) => r.abort(), { times: 1 });
    await b.getByRole("button", { name: "Mark unread" }).click();
    await expect
      .poll(() =>
        b.evaluate(() =>
          Object.keys(localStorage).some((k) => k.includes("unsent")),
        ),
      )
      .toBe(true);
    await b.reload();
    await expect(b.locator(".reading-tools")).toContainText("1 of 6");
    await a.goto("/academy?view=learning");
    await expect(
      a.locator("article").filter({ hasText: "How apps communicate" }),
    ).toContainText("1 of 6 read");
  } finally {
    await Promise.all(
      [a, b].map((page) => page.unrouteAll({ behavior: "wait" })),
    );
    await a.close();
    await b.close();
    await mf.dispose();
  }
});
test("Opt-in import and all three episodes work in a narrow profile", async ({
  page,
}) => {
  const { mf, connect, token } = await fixture();
  try {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/academy");
    await page.getByRole("checkbox").first().check();
    await connect(page, await token("student"));
    await page.goto("/academy?view=learning");
    await page.getByRole("button", { name: "Import guest progress" }).click();
    await expect(page.locator(".learn-stats")).toContainText("1Practiced");
    for (const e of series) {
      await page.goto("/academy?episode=" + e.id);
      await page
        .locator(".learn-actions")
        .getByText("Builder", { exact: true })
        .click();
      if (process.env.CAPTURE_LEARNING)
        await page.screenshot({
          path: "/tmp/" + e.id + ".jpg",
          fullPage: true,
        });
      const rail = page.locator(".lesson-rail button");
      await expect(rail).toHaveCount(e.sections.length);
      for (let i = 0; i < e.sections.length; i++) {
        await rail.nth(i).click();
        await page.locator(".machine button").last().click();
        await expect(page.locator(".flow-chart")).toContainText(
          episodes[e.id][i][6],
        );
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(320);
      }
    }
    const report = await new AxeBuilder({ page })
      .include(".learn-page")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
    await page.goto("/academy?view=learning");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByText("Create free profile")).toBeVisible();
  } finally {
    await mf.dispose();
  }
});
test("Free registration and MFA exchange open episodes without studio membership", async ({
  page,
}) => {
  const { mf, connect, db } = await fixture();
  const claims = {
    iss: "https://" + "x".repeat(20) + ".supabase.co/auth/v1",
    sub: "test-learner",
    aud: "authenticated",
    role: "authenticated",
    session_id: "test-session",
    aal: "aal2",
    exp: Math.floor(Date.now() / 1000) + 900,
  };
  const assertion =
    "fixture." +
    Buffer.from(JSON.stringify(claims)).toString("base64url") +
    ".fixture";
  try {
    await connect(page, "");
    await page.route("https://*.supabase.co/**", async (route) => {
      const url = new URL(route.request().url());
      const json = url.pathname.endsWith("/signup")
        ? {}
        : url.pathname.endsWith("/token")
          ? {
              access_token: "first",
              user: {
                factors: [
                  {
                    status: "verified",
                    factor_type: "totp",
                    id: "test-factor",
                  },
                ],
              },
            }
          : url.pathname.endsWith("/challenge")
            ? { id: "challenge" }
            : { access_token: assertion };
      await route.fulfill({
        json,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "apikey,authorization,content-type",
        },
      });
    });
    await page.goto("/academy?episode=square");
    await page.getByText("Create free profile").click();
    await page.getByLabel("Email", { exact: true }).fill("student@example.org");
    await page.getByLabel("Password", { exact: true }).fill("only-a-test");
    await page.getByRole("button", { name: "Create profile" }).click();
    await page.getByLabel("Email", { exact: true }).fill("student@example.org");
    await page.getByLabel("Password", { exact: true }).fill("only-a-test");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByLabel("Authenticator code").fill("123456");
    await page.getByText("Verify authenticator", { exact: true }).click();
    await expect(page.locator(".machine")).toContainText("$39 due");
    await page.getByRole("button", { name: "Mark read", exact: true }).click();
    await expect
      .poll(
        async () =>
          await db
            .prepare(
              "SELECT json_extract(library,'$.square.read') FROM learning_progress WHERE principal='test-learner'",
            )
            .first(),
      )
      .toEqual({ "json_extract(library,'$.square.read')": 1 });
    expect(
      await db.prepare("SELECT count(*) FROM studio_members").first("count(*)"),
    ).toBe(0);
  } finally {
    await page.unrouteAll({ behavior: "wait" });
    await mf.dispose();
  }
});
test("Private entries, revision conflicts and revocable project sharing", async () => {
  const { mf, token, post } = await fixture();
  try {
    const a = await token("author"),
      b = await token("peer");
    const scope = (await post(a, { op: "load" })).json.scope,
      peer = (await post(b, { op: "load" })).json.scope;
    const entry = {
      lesson: "wire",
      section: 1,
      setting: 2,
      proof: "Independent demonstration",
      title: "Orders",
      body: "private receipt",
      link: "",
      collection: "secret",
      kind: "Note",
    };
    const add = { scope, op: "addEntry", entry };
    expect((await post("", add)).status).toBe(403);
    expect(
      (
        await post(a, {
          ...add,
          entry: { ...entry, link: "javascript:alert(1)" },
        })
      ).status,
    ).toBe(400);
    const { id } = (await post(a, add)).json;
    const edit = {
      scope,
      id,
      revision: 1,
      op: "editEntry",
      entry: { ...entry, kind: "Project", body: "Two requests, one row." },
    };
    expect((await post(b, { ...edit, scope: peer })).status).toBe(409);
    expect(
      (await post(b, { scope: peer, op: "entries" })).json.entries,
    ).toEqual([]);
    expect((await post(a, { ...edit, op: "publishEntry" })).status).toBe(409);
    expect((await post(a, edit)).status).toBe(200);
    expect((await post(a, edit)).status).toBe(409);
    expect(
      JSON.stringify(
        (await post(a, { ...edit, revision: 2, op: "entryHistory" })).json,
      ),
    ).toContain("private receipt");
    expect(
      (await post(a, { ...edit, revision: 2, op: "publishEntry" })).status,
    ).toBe(200);
    const list = (await post(a, { scope, op: "entries" })).json.entries as {
      share: string;
    }[];
    const view = { op: "sharedProject", token: list[0].share };
    expect((await post("", view)).json).toEqual({
      project: {
        title: "Orders",
        proof: entry.proof,
        body: edit.entry.body,
        link: "",
      },
    });
    expect(
      (await post(a, { ...edit, revision: 3, op: "hideEntry" })).status,
    ).toBe(200);
    expect((await post("", view)).status).toBe(404);
    expect(
      (await post(a, { ...edit, revision: 4, op: "deleteEntry" })).status,
    ).toBe(200);
  } finally {
    await mf.dispose();
  }
});
test("Mobile service lab, save setting and return from the map", async ({
  page,
}) => {
  const { mf, connect, token } = await fixture();
  try {
    await connect(page, await token("tester"));
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/services/website-bug-fix?item=mobile");
    await page.locator(".service-demo button").first().click();
    await page.locator(".bench input").first().press("End");
    await page.getByText("Continue in the lab").click();
    await expect(page.locator(".bench output")).toContainText("Flexible");
    await page.getByText("Compare original").click();
    await expect(page.locator(".bench output")).toContainText("Desktop");
    await page.getByText("Restore setting").click();
    await page.getByText("Save to notebook").click();
    await page.getByText("Save privately", { exact: true }).click();
    await page.getByText("Open notebook").click();
    await page.getByText("Web design · Fit a phone").click();
    await expect(page.locator(".bench output")).toContainText("Flexible");
    await page.getByText("Knowledge map", { exact: true }).click();
    await page.getByLabel("Filter topics").selectOption("Saved");
    await expect(page.locator(".cluster button")).toHaveText("Web design");
    await page.getByText("Mark update reviewed").click();
    await expect(
      page.getByText("Update reviewed", { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
  } finally {
    await page.unrouteAll({ behavior: "wait" });
    await mf.dispose();
  }
});

async function instructor(
  f: Awaited<ReturnType<typeof fixture>>,
  who = "author",
) {
  const key = randomBytes(32).toString("hex");
  await f.db.batch([
    f.db.prepare("INSERT INTO studio_members VALUES(?,1)").bind(who),
    f.db
      .prepare("INSERT INTO member_sessions VALUES(?,?,unixepoch()+600)")
      .bind(sha(key), who),
    f.db.prepare("INSERT INTO academy_instructors VALUES(?)").bind(who),
  ]);
  return "none; __Host-review=" + key;
}
test("Authoring enforces private drafts, audience changes, roster removal and withdrawal", async () => {
  const f = await fixture();
  try {
    const key = await instructor(f),
      other = await instructor(f, "other"),
      student = await f.token("learner"),
      peer = await f.token("peer");
    const scope = sha("academy:author"),
      code = (await f.post(student, { op: "classList" })).json.code;
    const lesson = {
      title: "Routing",
      goal: "Explain the route",
      blocks: [
        { kind: "Text", heading: "Start", text: "First step", source: "" },
      ],
    };
    const save = {
      op: "classWrite",
      id: "",
      revision: 0,
      state: "Draft",
      lesson,
      scope,
      audience: "Public",
      targets: [],
    };
    expect(
      (await f.post(student, { ...save, scope: sha("academy:learner") }))
        .status,
    ).toBe(404);
    const { id } = (await f.post(key, save)).json;
    expect(id).toBeTruthy();
    const read = { op: "classRead", id };
    expect((await f.post("", read)).status).toBe(404);
    expect(
      (
        await f.post(other, {
          op: "classEdit",
          id,
          revision: 1,
          scope: sha("academy:other"),
        })
      ).status,
    ).toBe(404);
    const publish = { ...save, id, revision: 1, state: "Published" };
    expect(
      (
        await f.post(key, {
          ...publish,
          lesson: {
            ...lesson,
            blocks: [
              {
                ...lesson.blocks[0],
                kind: "Image",
                source: "//external.example/a.jpg",
              },
            ],
          },
        })
      ).status,
    ).toBe(400);
    expect((await f.post(key, publish)).status).toBe(200);
    expect((await f.post(key, publish)).status).toBe(409);
    expect(
      (
        await f.post(key, {
          ...save,
          id,
          revision: 2,
          lesson: { ...lesson, title: "Secret" },
        })
      ).status,
    ).toBe(200);
    expect((await f.post("", read)).json.lesson).toEqual(lesson);
    let revision = 3;
    for (const audience of ["Profile", "Enrolled", "Assigned", "Instructor"]) {
      expect(
        (
          await f.post(key, {
            ...publish,
            revision: revision++,
            audience,
            targets: [code],
          })
        ).status,
      ).toBe(200);
      expect((await f.post("", read)).status).toBe(404);
      if (audience === "Enrolled") {
        expect((await f.post(student, read)).status).toBe(404);
        await f.post(key, { op: "classEnroll", code, scope });
      }
      expect((await f.post(peer, read)).status).toBe(
        audience === "Profile" ? 200 : 404,
      );
      expect((await f.post(student, read)).status).toBe(
        audience === "Instructor" ? 404 : 200,
      );
      expect((await f.post(other, read)).status).toBe(
        ["Assigned", "Enrolled"].includes(audience) ? 404 : 200,
      );
      if (audience === "Enrolled") {
        await f.post(key, { op: "classRemove", code, scope });
        expect((await f.post(student, { op: "classList" })).json.list).toEqual(
          [],
        );
      }
    }
    expect(
      (await f.post(key, { ...publish, state: "Withdrawn", revision })).status,
    ).toBe(200);
    expect((await f.post(key, read)).status).toBe(404);
  } finally {
    await f.mf.dispose();
  }
});

test("Instructor builds a draft on mobile and a learner returns after a revision", async ({
  page,
  browser,
}) => {
  const f = await fixture(),
    student = await browser.newPage({ viewport: { width: 320, height: 840 } });
  try {
    const key = await instructor(f);
    await f.connect(page, key);
    await f.connect(student, await f.token("student"));
    await page.setViewportSize({ width: 375, height: 840 });
    await page.goto("/academy?view=classes");
    await page.getByRole("link", { name: "Instructor desk" }).click();
    await page.getByLabel("Lesson title").fill("How to recover an order");
    await page
      .getByLabel("What can someone do afterward?")
      .fill("Keep only one order after a retry.");
    await page.getByLabel("Block type").selectOption("Simulation");
    await page.getByLabel("Heading").fill("Retry the request");
    await page
      .getByLabel("Content", { exact: true })
      .fill("What happens if the customer taps twice?");
    await page
      .getByRole("combobox", { name: "Experiment" })
      .selectOption("database");
    await page.getByText("Add block").click();
    await page.getByLabel("Block type").last().selectOption("Question");
    await page.getByLabel("Heading").last().fill("Try a different situation");
    await page
      .getByLabel("Content", { exact: true })
      .last()
      .fill("A booking notification arrives twice. What should match?");
    await page
      .getByLabel("Answer or explanation")
      .fill("Check the booking ID.");
    await page.getByText("Preview lesson", { exact: true }).click();
    await expect(page.locator(".bench")).toBeVisible();
    await page.getByText("Save private draft").click();
    await expect(page.getByText("Private draft saved.")).toBeVisible();
    await student.goto("/academy?view=classes");
    await expect(
      student.getByText("No instructor lessons", { exact: false }),
    ).toBeVisible();
    await page.getByText("Publish lesson", { exact: true }).click();
    await page.getByText("Confirm publication").click();
    await expect(page.getByText("Lesson published.")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await student.reload();
    await student.getByText("Open lesson", { exact: true }).click();
    await student.locator(".bench input").press("End");
    await expect(student.locator(".bench output")).toContainText("1 row");
    await student.getByText("Mark read", { exact: true }).click();
    await student.getByText("See how it works").click();
    await student.getByText("Check your thinking").click();
    await expect(student.getByText("Check the booking ID.")).toBeVisible();
    await student.getByText("Save to notebook").click();
    await student.getByText("Save privately", { exact: true }).click();
    await student.getByText("Open notebook").click();
    await student.getByText("Instructor lesson · Section 2").click();
    await expect(
      student.getByRole("heading", { name: "Try a different situation" }),
    ).toBeVisible();
    expect(
      await student.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await page.getByLabel("Lesson title").fill("New edition");
    await page.getByText("Publish lesson", { exact: true }).click();
    await page.getByText("Confirm publication").click();
    await expect(page.getByText("Lesson published.")).toBeVisible();
    await student.reload();
    await expect(student.getByText("Open current edition")).toBeVisible();
    await student.getByText("Open current edition").click();
    await expect(student.locator(".lesson h2")).toContainText(
      "Retry the request",
    );
    await expect(student.locator(".reading-tools")).toContainText(
      "0 of 2 read",
    );
  } finally {
    await page.unrouteAll({ behavior: "wait" });
    await student.unrouteAll({ behavior: "wait" });
    await student.close();
    await f.mf.dispose();
  }
});
