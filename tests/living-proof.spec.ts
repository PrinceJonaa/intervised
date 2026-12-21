import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

test("proof video is deferred, one at a time, and can pause or leave view", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/proof/") && r.url().endsWith(".mp4"))
      requests.push(r.url());
  });
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto("/");
  expect(requests).toEqual([]);
  await expect(page.locator(".project-proof-background video")).toHaveCount(0);
  await page.locator("[data-project=heartz4sale]").scrollIntoViewIfNeeded();
  await expect(page.locator(".project-proof-background video")).toHaveCount(1);
  await expect(
    page.locator("[data-project=heartz4sale] video"),
  ).toHaveJSProperty("muted", true);
  await page.getByRole("button", { name: "Pause Heartz4Sale preview" }).click();
  await expect(page.locator(".project-proof-background video")).toHaveCount(0);
  await page.getByRole("button", { name: "Play Heartz4Sale preview" }).click();
  await expect(page.locator(".project-proof-background video")).toHaveCount(1);
  await page.locator("h1").scrollIntoViewIfNeeded();
  await expect(page.locator(".project-proof-background video")).toHaveCount(0);
});

test("reduced motion displays real stills without background video", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work");
  await expect(page.locator(".project-proof-background img")).toHaveCount(2);
  await expect(page.locator(".project-proof-background video")).toHaveCount(0);
  await page
    .getByRole("link", { name: /Heartz4Sale/ })
    .first()
    .click();
  await expect(
    page.getByText(
      "The artist homepage, release navigation and booking form. No booking was submitted.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Home to booking" }).click();
  await expect(page.getByRole("dialog").locator("video")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("service proof distinguishes actual regression and rule-based workflow", async ({
  page,
}) => {
  await page.goto("/services/website-bug-fix");
  await expect(page.getByText(/353px document width/)).toBeVisible();
  await page.getByRole("button", { name: "320px layout regression" }).click();
  await expect(page.getByRole("dialog").locator("img")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/services/ai-workflow-setup");
  await expect(
    page.getByText(/not an AI inference demonstration/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Service intake workflow" }).click();
  await expect(page.getByRole("dialog").locator("video")).toBeVisible();
});

test("gallery moves in view, pauses, and respects reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto("/");
  const row = page.locator(".scroll-frames");
  await row.scrollIntoViewIfNeeded();
  await expect.poll(() => row.evaluate((e) => e.scrollLeft)).toBeGreaterThan(5);
  await page
    .getByRole("button", { name: "Pause automatic photography scroll" })
    .click();
  const left = await row.evaluate((e) => e.scrollLeft);
  await page.waitForTimeout(500);
  expect(await row.evaluate((e) => e.scrollLeft)).toBe(left);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(
    page.getByRole("button", { name: "Play automatic photography scroll" }),
  ).toHaveCount(0);
});

test("proof views have no automated A/AA violations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of [
    "/work/heartz4sale",
    "/work/black-boy-band",
    "/services/website-bug-fix",
    "/services/ai-workflow-setup",
  ]) {
    await page.goto(path);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect
      .soft(
        result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        path,
      )
      .toEqual([]);
  }
});

test("desktop hover and focus select one visible project preview", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.locator(".client-projects").scrollIntoViewIfNeeded();
  const bbb = page.locator("[data-project=black-boy-band]");
  await bbb.locator("a").hover();
  await expect(bbb.locator("video")).toHaveCount(1);
  await expect(page.locator(".project-proof-background video")).toHaveCount(1);
  const hbk = page.locator("[data-project=heartz4sale]");
  await hbk.locator("a").focus();
  await expect(hbk.locator("video")).toHaveCount(1);
  await expect(page.locator(".project-proof-background video")).toHaveCount(1);
});

test("Popular services keep distinct covers and equal phone gutters", async ({
  page,
}) => {
  for (const width of [320, 353, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const cards = page.locator(".popular .cards");
    await cards.scrollIntoViewIfNeeded();
    await expect(cards.locator("img")).toHaveCount(4);
    await page.waitForFunction(() =>
      [
        ...document.querySelectorAll<HTMLImageElement>(".popular .card img"),
      ].every((i) => i.naturalWidth > 0),
    );
    const sources = await cards
      .locator("img")
      .evaluateAll((images) => images.map((i) => i.getAttribute("src")));
    expect(new Set(sources).size).toBe(4);
    for (const src of sources) expect(src).toMatch(/^\/services\/.+\.webp$/);
    for (const card of await cards.locator(".card").all()) {
      const box = await card.boundingBox();
      expect(box).not.toBeNull();
      expect(Math.abs(width - 2 * box!.x - box!.width)).toBeLessThan(1);
    }
  }
});
