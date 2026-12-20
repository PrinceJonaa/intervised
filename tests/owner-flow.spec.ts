import { test, expect } from "@playwright/test";
import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";

test("Owner creates work, member advances it and owner sees the handoff", async ({
  page,
}) => {
  const mf = new Miniflare({
    modules: true,
    compatibilityDate: "2026-06-01",
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
  });
  try {
    const db = await mf.getD1Database("DB");
    await db.batch(
      readFileSync("cloudflare/inquiries.sql", "utf8")
        .split(";")
        .filter((s) => s.trim())
        .map((s) => db.prepare(s)),
    );
    await db
      .prepare("INSERT INTO studio_members VALUES ('owner',1),('artist',1)")
      .run();
    await db.prepare("INSERT INTO studio_owners VALUES ('owner',1)").run();
    const tokens = {
      owner: randomBytes(32).toString("hex"),
      artist: randomBytes(32).toString("hex"),
    };
    for (const [user, token] of Object.entries(tokens))
      await db
        .prepare("INSERT INTO member_sessions VALUES (?,?,unixepoch()+600)")
        .bind(createHash("sha256").update(token).digest("hex"), user)
        .run();
    let current = tokens.owner;
    const origin = "https://www.intervised.com";
    await page.route("**/api/session", async (route) => {
      const res = await mf.dispatchFetch(origin + "/api/session", {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/json",
          cookie: "__Host-review=" + current,
        },
        body: route.request().postData(),
      });
      await route.fulfill({
        status: res.status,
        contentType: "application/json",
        body: await res.text(),
      });
    });
    await page.setViewportSize({ width: 390, height: 850 });
    const open = async () => {
      await page.goto("/account");
      await page.getByText("Continue with studio account").click();
    };
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await open();
    await click("People");
    await page.getByLabel("Team display name").fill("Artist A");
    await click("Add to my team");
    await expect(page.getByText("Remove from my team")).toBeVisible();
    await click("Projects");
    await page.getByLabel("Project lead").selectOption("Artist A");
    await page.getByLabel("Project title").fill("Live recording");
    await page.getByLabel("Scope and deliverables").fill("Mix the recording");
    await click("Save project");
    await expect(page.getByText("Live recording · Active")).toBeVisible();
    await click("Assignments");
    await click("Manage assignments");
    await page.getByLabel("Assign to").selectOption("Artist A");
    await page.getByLabel("Task title").fill("Check levels");
    await page
      .getByLabel("Deliverable and acceptance criteria")
      .fill("Verify stereo mix");
    await click("Create assignment");
    await expect(page.getByText("Assignment saved.")).toBeVisible();
    current = tokens.artist;
    await open();
    await click("Start assignment");
    await click("Mark ready for review");
    await expect(
      page.getByText("Ready for review", { exact: true }),
    ).toBeVisible();
    await click("Projects");
    await expect(page.getByText("Live recording")).toBeVisible();
    await expect(page.locator(".owner-hub")).toHaveCount(0);
    current = tokens.owner;
    await open();
    await expect(
      page
        .locator(".owner-grid button")
        .filter({ hasText: "Tasks ready" })
        .locator("strong"),
    ).toHaveText("1");
    await click("Assignments");
    await click("Manage assignments");
    await expect(
      page.getByText("Artist A · Check levels · Ready for review"),
    ).toBeVisible();
  } finally {
    await mf.dispose();
  }
});
