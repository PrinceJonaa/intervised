import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
for (const width of [320, 390, 1440]) {
  test(
    "Directory navigation and keyboard return " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 580 : 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      const trigger = page.getByRole("button", { name: "Open menu" });
      await trigger.click();
      const menu = page.getByRole("dialog", { name: "Site menu" });
      await expect(
        menu.getByRole("button", { name: "Close menu" }),
      ).toBeFocused();
      await expect(menu.locator(".directory-list a")).toHaveCount(6);
      await expect(
        menu.getByRole("link", { name: "Home", exact: true }),
      ).toBeVisible();
      expect(
        await menu.evaluate((d) => d.scrollWidth <= d.clientWidth),
      ).toBeTruthy();
      expect(
        await menu.evaluate((d) => d.getAnimations({ subtree: true }).length),
      ).toBe(0);
      const image = menu.locator(".directory-image img");
      const initial = await image.getAttribute("src");
      await menu.getByRole("link", { name: "Studio", exact: true }).focus();
      await expect(image).not.toHaveAttribute("src", initial!);
      await expect
        .poll(() => image.evaluate((i) => (i as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
      await page.keyboard.press("Enter");
      await expect(page.locator("#founders")).toBeFocused();
      await page.goBack();
      await expect(trigger).toBeFocused();
      await trigger.click();
      await menu.getByRole("link", { name: "Start a project" }).click();
      await expect(page).toHaveURL(/request\/custom$/);
      await trigger.click();
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
    },
  );
}
test("Directory accessibility and direct photography link", async ({
  page,
}) => {
  await page.goto("/work");
  await page.getByLabel("Open menu").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const result = await new AxeBuilder({ page })
    .include("#expanded-menu")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
  await dialog.getByRole("link", { name: "Photography" }).click();
  await expect(page.locator("h1")).toHaveText("Photography");
});

test("Service marks remain distinct, visible and decorative at phone and desktop sizes", async ({
  page,
}) => {
  await page.goto("/services");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const marks = page.locator(".service-directory .card .tag svg");
    await expect(marks).toHaveCount(22);
    const result = await marks.evaluateAll((els) =>
      els.map((el) => ({
        name: el.getAttribute("class"),
        decorative: el.getAttribute("aria-hidden") === "true",
        size: el.getBoundingClientRect().width,
        detail: !!el.querySelector(".studio-detail"),
      })),
    );
    expect(new Set(result.map((icon) => icon.name)).size).toEqual(
      result.length,
    );
    expect(
      result.every((icon) => icon.decorative && icon.size >= 18 && icon.detail),
    ).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
