import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

test("Menu to lesson to Square request on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".mobile-nav a").nth(2)).toHaveText("Services");
  await page.getByLabel("Open menu").click();
  const link = page.locator(".directory-list a").first();
  await expect(link).toHaveText(/Services & pricing/);
  await link.click();
  await page.getByLabel("Search services").fill("connect your apps");
  await page.locator(".card").filter({ hasText: "Connect your apps" }).click();
  await expect(page.locator(".price-now")).toContainText("$249");
  const lesson = page.locator(".lesson");
  await lesson.getByText("See how it works").click();
  await lesson.getByText("Next", { exact: true }).click();
  await lesson.getByText("Get latest release").click();
  await expect(lesson.locator(".sleeve").first()).toHaveText("Daybreak");
  await lesson.getByText("Next", { exact: true }).click();
  await lesson.getByText("Release a new song").click();
  await expect(lesson.locator(".sleeve").first()).toHaveText("Nightfall");
  await lesson.getByText("Connected", { exact: true }).click();
  await expect(lesson.locator(".sleeve").first()).toHaveText("Afterglow");
  await lesson.getByText("Next", { exact: true }).click();
  await lesson.locator("select").selectOption({ label: "Inventory" });
  await expect(lesson).toContainText("warehouse");
  await lesson.getByText("Next", { exact: true }).click();
  await lesson.getByLabel("What should happen?").fill("Show the new record");
  await lesson.getByText("Add to checkout brief").click();
  await page.locator(".service-dock button").click();
  const sheet = page.getByRole("dialog", { name: "Checkout" });
  await expect(sheet.locator("textarea")).toHaveValue(/Show the new record/);
  await sheet.getByLabel("Name", { exact: true }).fill("Test Client");
  await sheet.getByLabel("Email").fill("test@example.org");
  await sheet.getByRole("checkbox").check();
  await page.route("**/api/session", (route) => {
    const data = route.request().postDataJSON();
    expect([data.slug, data.total, data.notes]).toEqual([
      "api",
      "24900",
      "My website / Music platform — Show the new record",
    ]);
    return route.fulfill({ status: 503, json: { error: "Test received" } });
  });
  await sheet.getByRole("button", { name: /with Square/ }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Test received");
});
test("Goals choose the priced package, filters compose and guest briefs reach requests", async ({
  page,
}) => {
  await page.goto("/services");
  await page.locator("#outcome").selectOption({ label: "Sell online" });
  const first = page.locator(".card").first();
  await expect(first).toContainText("Accept online payments");
  await expect(first).toContainText("$449");
  await expect(page.locator(".card").nth(1)).toContainText("$599");
  await expect(page.locator(".card").nth(2)).toContainText("$199");
  await first.click();
  await expect(page.locator(".variant select")).toHaveValue("payments");
  await expect(page.locator(".lesson")).toHaveCount(0);
  await page.goBack();
  await page.getByLabel("Search services").fill("unmatchedxyz");
  await page.getByLabel("Clear search").click();
  await expect(page.locator("#outcome")).toHaveValue("Sell online");
  await page.goto("/academy?lesson=api");
  await page.getByRole("button", { name: "Plan your connection" }).click();
  await page.getByLabel("What should happen?").fill("Get the booking dates");
  await page.getByText("Request custom work with this idea").click();
  await expect(page.getByLabel("Project details")).toHaveValue(
    /Get the booking dates/,
  );
  await expect(page).not.toHaveURL(/booking.dates/);
});
test("Public glossary and visual lesson fit a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/services/api-integration");
  await page.locator(".dictionary summary").click();
  await page.locator(".dictionary select").selectOption({ label: "Endpoint" });
  await expect(page.locator(".dictionary")).toContainText("specific place");
  for (const button of await page.locator(".lesson-rail button").all()) {
    await button.click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  }
  const result = await new AxeBuilder({ page })
    .include(".lesson")
    .include(".dictionary")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
});
