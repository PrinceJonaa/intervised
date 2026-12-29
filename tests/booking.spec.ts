import { test, expect } from "@playwright/test";
import { INITIAL_E11_CATALOG } from "../src/e11";

const slot = {
  startUtc: new Date(Date.now() + 5 * 86400000).toISOString(),
  endUtc: new Date(Date.now() + 5 * 86400000 + 120 * 60000).toISOString(),
  labelNy: "Next studio opening",
  available: true,
};

async function mockBooking(page: import("@playwright/test").Page) {
  await page.route("**/api/catalog", (route) =>
    route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify({ items: INITIAL_E11_CATALOG }) }));
  await page.route("**/api/availability?**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify({ slots: [slot, { ...slot, startUtc: new Date(Date.now() + 6 * 86400000).toISOString(), available: false }] }) }));
}

for (const width of [320, 390, 1440]) {
  test("CED booking preserves details and selection at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockBooking(page);
    const requests: Record<string, unknown>[] = [];
    await page.route("**/api/intake", async (route) => {
      requests.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ receipt: "IV-123456789ABC" }) });
    });

    await page.goto("/booking");
    await expect(page.getByRole("heading", { name: /Make room for your sound/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Recording session \(2 hours\)/ })).toHaveAttribute("aria-pressed", "true");
    await page.screenshot({ path: `test-results/ced-booking-${width}-01-service.png`, fullPage: true });
    await page.getByRole("button", { name: "Find a time" }).click();
    await expect(page.getByRole("heading", { name: "Your next session starts here." })).toBeVisible();
    await page.screenshot({ path: `test-results/ced-booking-${width}-02-times.png`, fullPage: true });
    await page.locator(".ced-booking-times button:not([disabled])").first().click();
    await page.getByRole("button", { name: "Continue with this time" }).click();
    await page.getByLabel("Your name").fill("Example Client");
    await page.getByLabel("Email address").fill("example@example.com");
    await page.getByLabel(/What are you working on/).fill("One demo vocal.");
    await page.screenshot({ path: `test-results/ced-booking-${width}-03-details.png`, fullPage: true });
    await page.getByRole("button", { name: "Change date or time" }).click();
    await expect(page.locator(".ced-booking-times button[aria-pressed=true]")).toHaveCount(1);
    await page.getByRole("button", { name: "Continue with this time" }).click();
    await expect(page.getByLabel("Your name")).toHaveValue("Example Client");
    await expect(page.getByLabel("Email address")).toHaveValue("example@example.com");
    await expect(page.getByText("No charge is taken on this page.")).toBeVisible();
    await page.getByRole("button", { name: "Send booking request" }).click();
    await expect(page.getByRole("heading", { name: "Your request is in." })).toBeVisible();
    await expect(page.getByText("IV-123456789ABC")).toBeVisible();
    await page.screenshot({ path: `test-results/ced-booking-${width}-04-receipt.png`, fullPage: true });
    expect(requests[0]?.details).toContain("not a confirmed appointment");
    expect(requests[0]?.details).toContain("50% deposit");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}

test("CED booking reports a stale slot without losing contact information", async ({ page }) => {
  await page.route("**/api/catalog", (route) =>
    route.fulfill({ status: 200, json: { items: INITIAL_E11_CATALOG } }));
  let checks = 0;
  await page.route("**/api/availability?**", (route) => {
    checks += 1;
    return route.fulfill({ status: 200, json: { slots: [{ ...slot, available: checks === 1 }] } });
  });
  await page.goto("/booking");
  await page.getByRole("button", { name: "Find a time" }).click();
  await page.locator(".ced-booking-times button:not([disabled])").first().click();
  await page.getByRole("button", { name: "Continue with this time" }).click();
  await page.getByLabel("Your name").fill("Example Client");
  await page.getByLabel("Email address").fill("example@example.com");
  await page.getByRole("button", { name: "Send booking request" }).click();
  await expect(page.getByText(/That opening is no longer available/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your next session starts here." })).toBeVisible();
  await expect(page.locator(".ced-booking-times button[aria-pressed=true]")).toHaveCount(0);
  await page.getByRole("button", { name: "Change session" }).click();
  await page.getByRole("button", { name: /Recording session \(1 hour\)/ }).click();
  await page.getByRole("button", { name: "Find a time" }).click();
  await expect(page.getByRole("heading", { name: "Your next session starts here." })).toBeVisible();
});
