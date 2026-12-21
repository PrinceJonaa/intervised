import { test, expect } from "@playwright/test";
import { divisions } from "../src/model";
test("Each discipline carries its mark and color into the service catalog", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 353, height: 810 });
  await page.goto("/");
  const signals = new Set<string>();
  for (const name of divisions) {
    const link = page
      .getByRole("navigation", { name: "Studio disciplines" })
      .getByRole("link", { name, exact: true });
    const art = link.locator(".division-art");
    await expect(art).toHaveAttribute("aria-hidden", "true");
    const color = await art.evaluate((node) => getComputedStyle(node).color);
    signals.add(color);
    await link.focus();
    expect(
      await art.evaluate(
        (node) => node.getAnimations({ subtree: true }).length,
      ),
    ).toBe(0);
    await link.press("Enter");
    const heading = page.getByRole("heading", { name, level: 1, exact: true });
    await expect(heading.locator(".division-art")).toHaveCSS("color", color);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(353);
    await page.goBack();
  }
  expect(signals.size).toBe(4);
});
