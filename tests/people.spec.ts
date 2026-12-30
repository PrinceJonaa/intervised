import { test, expect } from "@playwright/test";
for (const width of [320, 1440])
  test("Studio credits " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/about");
    await page.getByText(/View Prince Jona/).click();
    await page
      .getByRole("link", { name: /Heartz4Sale/ })
      .first()
      .click();
    await page.getByText("Project credits").click();
    await page.locator(".studio-credits a").click();
    await expect(page.locator("h1")).toHaveText("Prince Jona");
    await page.getByText("Meet the studio").click();
    await page.getByText(/View Reina/).click();
    await page.reload();
    await expect(page.locator("h1")).toHaveText("Reina Hondo");
    await expect(page.getByText("Selected credits")).toHaveCount(0);
    for (const id of ["black-boy-band", "isms", "unknown"]) {
      await page.goto("/about?profile=" + id);
      await expect(page.locator("h1")).toContainText(
        id === "isms"
          ? "ISMS"
          : id === "unknown"
            ? "Mutually"
            : "Black Boy Band",
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  });
test("Open evidence directly from a profile and close with Escape", async ({
  page,
}) => {
  await page.goto("/about?profile=prince-jona");
  for (const [title, scene, clip] of [
    ["Moving homepage", "Home to booking", "booking"],
    ["BBB.TV", "Record shop", "shop"],
  ]) {
    await page.getByRole("button", { name: title }).click();
    const video = page.getByRole("dialog").locator("video");
    await expect(video).toBeVisible();
    await expect
      .poll(() => video.evaluate((v) => (v as HTMLVideoElement).readyState))
      .toBeGreaterThan(0);
    await page.getByRole("dialog").getByRole("button", { name: scene }).click();
    await expect(video).toHaveAttribute("src", "/proof/" + clip + ".mp4");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});
