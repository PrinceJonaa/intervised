import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

test("Archive keeps series and sequence position across reloads and zoom", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/photography");
  await page.getByRole("button", { name: "Mel", exact: true }).click();
  await page.getByRole("button", { name: "Sequence" }).click();
  await page.getByLabel("Next frame").click();
  const caption = page.locator(".sequence-copy h2");
  const title = await caption.innerText();
  await page.reload();
  await expect(caption).toHaveText(title);
  await expect
    .poll(() =>
      page
        .locator(".sequence-image img")
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.locator(".sequence-image").click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByText("Fit image")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".sequence-image")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(caption).not.toHaveText(title);
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await expect(page).toHaveURL(/photography\?series=Mel$/);
});
test("A filtered beat plays on demand, seeks and stays on across pages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith(".mp3")) requests.push(r.url());
  });
  await page.goto("/catalog");
  await page.getByLabel("Search music").fill("best dream");
  await expect(page.locator(".record-cut")).toHaveCount(1);
  expect(
    (await page.locator(".sound-wave path").getAttribute("d"))?.match(/M/g),
  ).toHaveLength(96);
  expect(requests).toHaveLength(0);
  await page.getByRole("button", { name: "Listen · Best Dream" }).click();
  const audio = page.locator("audio");
  await expect
    .poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeGreaterThan(0);
  const seek = page.getByRole("slider", { name: "Seek", exact: true });
  await expect(seek).toBeEnabled();
  await seek.click({ position: { x: 45, y: 22 } });
  await expect
    .poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeGreaterThan(5);
  await page.locator(".record-cover").click();
  await expect(
    page.getByRole("button", { name: "Pause Best Dream" }),
  ).toBeVisible();
  await page.getByText("Open radio queue").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("h2")).toHaveText("Best Dream");
  const check = await new AxeBuilder({ page })
    .include(".station")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    check.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
  await dialog.getByRole("button", { name: "Pause radio" }).click();
  await expect(audio).toHaveJSProperty("paused", true);
  await page.keyboard.press("Escape");
  await expect(page.getByText("Open radio queue")).toBeFocused();
});
test("Immersive views fit mobile and desktop", async ({ page }) => {
  for (const path of [
    "/photography?view=sequence",
    "/catalog",
    "/catalog/product/step-dad",
  ]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 820 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path,
      ).toBeTruthy();
    }
    const result = await new AxeBuilder({ page })
      .include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
});
