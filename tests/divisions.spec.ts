import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

for (const [division, count] of Object.entries({
  Audio: 2,
  Visuals: 5,
  Web: 3,
  Systems: 7,
})) {
  test("Division experience " + division, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/services/" + division.toLowerCase());
    const stage = page.getByRole("region", { name: division + " showcase" });
    await expect(stage).toBeVisible();
    await expect(page.locator(".card")).toHaveCount(count);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
    const scan = await new AxeBuilder({ page })
      .include(".division-stage")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
    await page.setViewportSize({ width: 390, height: 844 });
    if (division === "Audio") {
      await stage
        .getByRole("button", { name: "Play December Rain" })
        .click();
      await expect
        .poll(() =>
          page
            .locator("audio")
            .evaluate((el: HTMLAudioElement) => el.currentTime),
        )
        .toBeGreaterThan(0);
      await stage
        .getByRole("button", { name: "Pause December Rain" })
        .click();
      await expect(page.locator("audio")).toHaveJSProperty("paused", true);
    } else if (division === "Visuals") {
      await stage.getByRole("button", { name: /Show Black Boy Band/ }).click();
      const open = stage.getByRole("button", { name: /Enlarge/ });
      await open.click();
      const viewer = page.getByRole("dialog");
      await expect(viewer.getByText(/Featured artists/)).toBeVisible();
      await page.keyboard.press("ArrowRight");
      await expect(viewer.getByText(/Electric pink/)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(open).toBeFocused();
    } else if (division === "Web") {
      await stage.getByRole("button", { name: "Black Boy Band" }).click();
      await stage.getByRole("button", { name: "BBB.TV" }).click();
      await page.getByRole("button", { name: "Record shop" }).click();
      await expect(page.locator("dialog video")).toHaveAttribute(
        "src",
        "/proof/shop.mp4",
      );
      await page.keyboard.press("Escape");
      await expect(stage.getByText("Case study")).toHaveAttribute(
        "href",
        "/work/black-boy-band",
      );
    } else {
      await stage.getByLabel("Tempo (BPM)").fill("0");
      const download = stage.getByText("Download CSV");
      await expect(download).toBeDisabled();
      await stage.getByLabel("Tempo (BPM)").fill("96");
      await stage.getByLabel("Cut every").selectOption("8");
      await expect(stage.getByText("00:20.000")).toBeVisible();
      const ready = page.waitForEvent("download");
      await download.click();
      expect((await ready).suggestedFilename()).toBe("cues-96bpm-8bars.csv");
    }
    await stage.getByText("Browse services").click();
    await expect(page.locator("#offerings")).toBeFocused();
    await page.getByLabel("Search services").fill("zzz");
    await expect(page.getByText(/No matches/)).toBeVisible();
    await page.getByLabel("Clear search").click();
    await expect(page.locator(".card")).toHaveCount(count);
  });
}
