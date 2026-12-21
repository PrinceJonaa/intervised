import { test, expect } from "@playwright/test";
import { Miniflare } from "miniflare";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { rhythm } from "../src/systems";
test("Explicit private export round trip preserves bytes and denies a different account", async ({
  page,
}) => {
  const mf = new Miniflare({
    modules: true,
    compatibilityDate: "2026-06-01",
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
    r2Buckets: ["MEDIA"],
  });
  try {
    const db = await mf.getD1Database("DB");
    await db.batch(
      readFileSync("cloudflare/inquiries.sql", "utf8")
        .split(";")
        .filter((s) => s.trim())
        .map((s) => db.prepare(s)),
    );
    const token = randomBytes(32).toString("hex");
    const hash = (bytes: Buffer | string) =>
      createHash("sha256").update(bytes).digest("hex");
    await db
      .prepare("INSERT INTO studio_members VALUES('editor',1),('other',1)")
      .run();
    await db
      .prepare("INSERT INTO member_sessions VALUES(?,'editor',unixepoch()+600)")
      .bind(hash(token))
      .run();
    const origin = "https://www.intervised.com";
    const dispatch = (path: string, type: string, body: Buffer | string) =>
      mf.dispatchFetch(origin + path, {
        method: "POST",
        headers: {
          origin,
          cookie: "__Host-review=" + token,
          "content-type": type,
        },
        body,
      });
    await page.route("**/api/**", async (route) => {
      const req = route.request();
      const r = await dispatch(
        new URL(req.url()).pathname,
        req.headers()["content-type"],
        req.postDataBuffer()!,
      );
      await route.fulfill({
        status: r.status,
        contentType: "application/json",
        body: await r.text(),
      });
    });
    await page.route(rhythm.url + "**", (r) => r.abort());
    await page.goto(rhythm.workspace);
    await page.getByRole("button", { name: "Outputs" }).click();
    const path =
      process.env.RHYTHMCUT_TEST_EXPORT || "public/clips/gallery-session.mp4";
    const bytes = readFileSync(path);
    await page
      .getByLabel("Exported video")
      .setInputFiles({
        name: "session.mp4",
        mimeType: "video/mp4",
        buffer: bytes,
      });
    await expect(
      page.getByRole("button", { name: "Save to private media" }),
    ).toBeEnabled();
    expect(await db.prepare("SELECT 1 FROM private_clips").first()).toBeNull();
    await page.getByRole("button", { name: "Save to private media" }).click();
    await expect(page.getByText(/Verified in private media/)).toBeVisible({
      timeout: 15000,
    });
    const read = () =>
      dispatch(
        "/api/media",
        "application/json",
        JSON.stringify({ action: "playClip", checksum: hash(bytes) }),
      );
    expect(hash(Buffer.from(await (await read()).arrayBuffer()))).toBe(
      hash(bytes),
    );
    await db.prepare("UPDATE member_sessions SET principal='other'").run();
    expect((await read()).status).toBe(404);
  } finally {
    await mf.dispose();
  }
});
