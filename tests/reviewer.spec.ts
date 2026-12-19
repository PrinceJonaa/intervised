import { test, expect } from "@playwright/test";
test("Mobile reviewer remains locked until authorized and sends the observed revision", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/account?reviews");
  const load = page.getByText("Load review queue");
  await load.click();
  await expect(page.getByRole("status")).toContainText("unavailable");
  const sample = {
    receipt: "TEST-1234567890",
    version: 3,
    details: "Example only",
    decision: null,
  };
  await page.route("**/api/reviews", (route) =>
    route.fulfill({ json: { items: [sample] } }),
  );
  await load.click();
  await page.getByText(/TEST-1234567890/).click();
  await page.locator("select[name=decision]").selectOption("revision");
  await page
    .locator("[name=reasoning]")
    .fill("Check keyboard navigation again");
  const sent = page.waitForRequest("**/api/reviews");
  await page.getByText("Save private review").click();
  expect((await sent).postDataJSON()).toMatchObject({
    version: 3,
    decision: "revision",
    receipt: sample.receipt,
  });
});
