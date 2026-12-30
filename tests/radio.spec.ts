import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
test.use({
  viewport: { width: 320, height: 720 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: "reduce",
});
test("a single radio persists, accepts touch and yields to the Lab filter", async ({
  page,
}) => {
  await page.goto("/beats");
  const a = page.locator("audio[data-radio]");
  await page.getByLabel("Play December Rain").tap();
  await expect(a).toHaveJSProperty("paused", false);
  await page
    .getByRole("navigation", { name: "Mobile primary" })
    .getByText("Home")
    .tap();
  await expect(page.locator("header")).toHaveCount(1);
  await expect(a).toHaveCount(1);
  await expect(a).toHaveJSProperty("paused", false);
  await page.getByLabel(/Expand radio/).tap();
  const dialog = page.getByRole("dialog");
  for (const player of [page.locator(".air"), dialog]) {
    const offset = await player.locator(".radio-play").evaluate(button => {
      const icon = button.querySelector("svg")!.getBoundingClientRect();
      const box = button.getBoundingClientRect();
      return Math.abs(icon.left + icon.width / 2 - box.left - box.width / 2);
    });
    expect(offset).toBeLessThan(1);
  }
  await dialog.locator(".station-row").last().scrollIntoViewIfNeeded();
  await expect(dialog.getByLabel("Close", { exact: true })).toBeInViewport();
  await dialog.getByLabel("Next track").tap();
  await expect(dialog.locator("h2")).toHaveText("Best Dream");
  await dialog.getByLabel("Previous track").tap();
  await dialog.getByLabel("Save December Rain").tap();
  await dialog.getByText("Shuffle").tap();
  await dialog.getByText("Repeat · off").tap();
  await dialog.getByLabel("Seek").press("End");
  await expect(dialog.getByText("Playlist · 1")).toBeVisible();
  expect(
    await dialog.evaluate((d) => d.scrollWidth - d.clientWidth),
  ).toBeLessThanOrEqual(1);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
  await dialog.getByLabel("Close", { exact: true }).tap();
  await page.getByLabel("Open menu").tap();
  await page
    .getByRole("navigation", { name: "Explore", exact: true })
    .getByText("Lab")
    .tap();
  await page.getByText("Hear filtered").tap();
  await expect(a).toHaveJSProperty("paused", true);
  await page.getByLabel("Play radio").tap();
  await expect(page.getByLabel("Stop playback", { exact: true })).toBeDisabled();
  await page.getByLabel("Close radio").tap();
  await expect(a).not.toHaveAttribute("src", /.+/);
  await page.goto("/");
  await page.getByLabel("Open Intervised radio").tap();
  await expect(page.getByText("Playlist · 1")).toBeVisible();
  await expect(a).toHaveJSProperty("paused", true);
});
test("explicit public cache supports offline byte ranges and deletion", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByLabel("Open Intervised radio").click();
  const cache = page.getByLabel("Offline December Rain");
  await cache.click();
  await expect(cache).toHaveAttribute("aria-pressed", "true");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  try {
    expect(
      await page.evaluate(async () => {
        const r = await fetch("/beats/december-rain.mp3", {
          headers: { Range: "bytes=0-99" },
        });
        return [r.status, (await r.arrayBuffer()).byteLength];
      }),
    ).toEqual([206, 100]);
  } finally {
    await context.setOffline(false);
  }
  await cache.click();
  await expect(cache).toHaveAttribute("aria-pressed", "false");
});
test("reduced motion uses static imagery, no renderer or unsolicited music", async ({
  page,
}) => {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  await page.goto("/");
  await page.waitForTimeout(1400);
  expect(
    urls.filter((s) => s.includes("/engine/") || s.endsWith(".mp3")),
  ).toEqual([]);
});
