import { test, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { rhythm as app } from "../src/systems";

async function upstream(page: Page, changed = false) {
  const requests: string[] = [];
  await page.route(app.url + "**", async (route) => {
    const url = route.request().url();
    requests.push(url);
    if (url.endsWith("release.json"))
      return route.fulfill({
        headers: { "Access-Control-Allow-Origin": "*" },
        json: {
          app: "RhythmCut",
          path: "/rhythmcut/",
          publicationMode: "pinned",
          version: app.release.version,
          commit: changed ? "unapproved" : app.release.commit,
        },
      });
    return route.fulfill({
      contentType: "text/html",
      headers: { "Access-Control-Allow-Origin": "*" },
      body:
        route.request().resourceType() === "document"
          ? '<html lang="en"><title>Editor fixture</title><body><main><h1>Projects</h1><input aria-label="Project" oninput="localStorage.setItem(\'name\',this.value)"><script>document.querySelector("input").value=localStorage.getItem("name")||""</script></main></body></html>'
          : '<script src="' + app.release.entry + '"></script>',
    });
  });
  return requests;
}
test("Systems defers the independent app and preserves guest storage", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const requests = await upstream(page);
  await page.goto("/systems");
  await page.getByText("How it works", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "First cut" })).toBeVisible();
  expect(requests).toHaveLength(0);
  await page.getByText("Open RhythmCut", { exact: true }).click();
  const editor = page.frameLocator("iframe").getByLabel("Project");
  await editor.fill("Session one");
  await expect(page.locator("iframe")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.reload();
  await expect(editor).toHaveValue("Session one");
  await page.getByRole("button", { name: "Outputs" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "Back to RhythmCut guide" }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations.map((x) => x.id),
  ).toEqual([]);
});
test("Unverified release leaves guest data alone and offers recovery", async ({
  page,
}) => {
  await upstream(page, true);
  await page.goto(app.workspace);
  await expect(page.getByText("Editor unavailable")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.unrouteAll();
  await upstream(page);
  await page.getByText("Try again").click();
  await expect(page.frameLocator("iframe").getByLabel("Project")).toBeVisible();
});
test("A local export is previewed before consent and denied to a guest", async ({
  page,
}) => {
  await upstream(page);
  let writes = 0;
  await page.route("**/api/session", (r) =>
    r.fulfill({ json: { signedIn: false } }),
  );
  await page.route("**/api/media", (r) => {
    writes++;
    return r.abort();
  });
  await page.goto(app.workspace);
  await page.getByRole("button", { name: "Outputs" }).click();
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 90;
    const ctx = canvas.getContext("2d")!,
      stream = canvas.captureStream(20);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise<void>(
      (resolve) => (recorder.onstop = () => resolve()),
    );
    recorder.start();
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(i * 10, 0, 10, 50);
      await new Promise((r) => setTimeout(r, 50));
    }
    recorder.stop();
    await done;
    stream.getTracks().forEach((t) => t.stop());
    return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  });
  await page
    .getByLabel("Exported video")
    .setInputFiles({
      name: "sample.webm",
      mimeType: "video/webm",
      buffer: Buffer.from(bytes),
    });
  await expect(page.getByText(/160 × 90/)).toBeVisible();
  expect(writes).toBe(0);
  await page.getByText("Save to private media").click();
  await expect(page.getByText(/Sign in through Account/)).toBeVisible();
  expect(writes).toBe(0);
});
