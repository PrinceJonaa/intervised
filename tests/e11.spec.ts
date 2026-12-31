import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

for (const width of [320, 390, 768, 1024, 1440]) {
  test("E11 package builder layout and overflow " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/packages");
    await expect(page.getByRole("heading", { name: "Build a package" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
}

test("E11 package builder bundle override, 50/100 schedule, Afterpay disclosure, and axe", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/packages");

  // No 25% standard deposit anywhere.
  await expect(page.locator(".e11-schedule")).not.toContainText("25%");
  await expect(page.locator(".e11-afterpay")).toHaveCount(0);

  // Select $100 promotional bundle and verify override + totals.
  await page.getByLabel(/Complete song package/i).check();
  await expect(page.locator(".e11-line-items")).toContainText("covered by bundle");
  await expect(page.locator(".e11-totals")).toContainText("$100.00");
  await expect(page.locator(".e11-totals")).toContainText("$50.00");

  // Switch to 100% full payment -> Afterpay disclosure appears.
  await page.getByLabel(/100% full payment/i).check();
  await expect(page.locator(".e11-afterpay")).toBeVisible();
  await expect(page.locator(".e11-afterpay")).toContainText("Square-native Afterpay");

  // Accessibility check on mobile viewport.
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
});

test("E10.09/E10.10 key public routes overflow check at 320px and 390px", async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ["/", "/services", "/catalog", "/account", "/work"]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `overflow on ${route} at ${width}px`).toBe(false);
    }
  }
});

test("CED package shortcuts preserve selections and move focus on small screens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 655 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/availability?**", route => route.fulfill({
    json: { slots: [{ startUtc: "2027-01-10T22:00:00Z", labelNy: "5:00 PM", available: true }] },
  }));
  await page.goto("/packages");
  const nav = page.getByRole("navigation", { name: "Package sections" });
  await page.getByLabel(/Complete song package/i).check();
  await nav.getByRole("button", { name: /Time/ }).click();
  await expect(page.getByRole("heading", { name: "Studio availability" })).toBeFocused();
  await expect(page.getByLabel("Choose a date")).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: /5:00 PM/ }).click();
  await nav.getByRole("button", { name: /Review/ }).click();
  await expect(page.getByRole("heading", { name: "Estimate summary" })).toBeFocused();
  await expect(page.locator(".ced-booking-summary")).toContainText("5:00 PM ET");
  await expect(page.locator(".e11-totals")).toContainText("$100.00");
  await page.getByRole("button", { name: "Edit services" }).click();
  await expect(page.getByLabel(/Complete song package/i)).toBeChecked();
  await expect(page.getByRole("heading", { name: "What do you need?" })).toBeFocused();
});
