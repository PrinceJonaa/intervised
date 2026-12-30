import { test, expect } from "@playwright/test";
test("Academy sample reaches isolated intake without publishing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/academy");
  await page.getByRole("button", { name: "Web", exact: true }).click();
  await page.getByText("Request a work sample review").click();
  await expect(page.getByText(/Try it at 320/)).toBeVisible();
  await page.locator("[name=name]").fill("Sample Tester");
  await page.locator("[name=email]").fill("sample@example.com");
  await page.locator("[name=sample]").fill("http://example.com");
  await page.locator("[name=role]").fill("I built the navigation.");
  await page.locator("[name=result]").fill("All links reachable by keyboard.");
  await page.getByText("Send review request").click();
  await expect(page.getByRole("alert")).toContainText("Use a valid HTTPS link");
  await expect(page.getByLabel("Work sample link")).toBeFocused();
  await page.locator("[name=sample]").fill("https://example.com/demo");
  const response = page.waitForResponse("**/api/intake", { timeout: 6000 });
  await page.getByText("Send review request").click();
  const res = await response;
  expect(res.ok()).toBeTruthy();
  const body = res.request().postDataJSON();
  expect(body.details).toContain("Web / Test a layout");
  expect(body.details).toContain("Feedback only.");
  expect(body.details).toContain("I built the navigation.");
  expect(body).not.toHaveProperty("role");
});
test("Unrecognized tracks keep standard contact", async ({ page }) => {
  await page.goto("/contact?review=unknown");
  await expect(page.getByLabel("Your message")).toBeVisible();
});
