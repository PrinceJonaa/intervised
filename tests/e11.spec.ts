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

test("mixed packages keep the full estimate through edits, inquiry and receipt", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 655 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let details = "";
  await page.route("**/api/intake", route => {
    details = route.request().postDataJSON().details;
    return route.fulfill({ json: { receipt: "IV-123456789ABC" } });
  });
  await page.goto("/packages");
  await page.getByLabel(/Complete song package/i).check();
  await page.getByLabel(/Portrait photography/i).check();
  await page.getByLabel(/100% full payment/i).check();
  await page.getByText("Request this scope").click();
  await page.getByText("Edit package").click();
  await expect(page.getByLabel(/Portrait photography/i)).toBeChecked();
  await expect(page.getByLabel(/100% full payment/i)).toBeChecked();
  await page.getByText("Request this scope").click();
  const message = page.getByLabel("Package details and notes");
  const estimate = await message.inputValue();
  expect(estimate).toContain("Complete song package");
  expect(estimate).toContain("Portrait photography");
  expect(estimate).toContain("100% payment");
  expect(estimate).toContain("$200.00");
  expect(estimate.length).toBeGreaterThan(120);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByLabel("Your name").fill("Test Client");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByRole("button", { name: "Send package request" }).click();
  await expect(page.getByText("IV-123456789ABC")).toBeVisible();
  expect(details).toBe(estimate);
});
