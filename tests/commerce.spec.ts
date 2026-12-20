import { test, expect } from "@playwright/test";
test("mobile commercial terms and sandbox status", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/api/session", (route) => {
    const p = route.request().postDataJSON();
    return route.fulfill({
      json:
        p.action === "status"
          ? { signedIn: true, owner: true }
          : p.operation === "commercial"
            ? {
                history:
                  p.step === "quote"
                    ? [
                        {
                          version: 1,
                          snapshot: {
                            ...p,
                            total: 12500,
                            deposit: 2500,
                            revision: 1,
                            version: 1,
                            bills: [],
                          },
                        },
                      ]
                    : [],
              }
            : {
                people: [],
                projects: [],
                messages: [{ id: "request", name: "Test", service: "Mix" }],
                events: [],
                stats: { ready: 0 },
              },
    });
  });
  await page.goto("/account");
  await page.getByText("Continue with studio account").click();
  await page.getByRole("button", { name: "Commerce", exact: true }).click();
  await page.getByLabel("Inquiry").selectOption("request");
  await page.getByText("Open or refresh").click();
  await page.getByLabel("Scope and deliverables").fill("Recording");
  await page.getByLabel("Total USD").fill("125");
  await page.getByLabel("Deposit USD").fill("25");
  await page
    .getByLabel("Cancellation and refund terms")
    .fill("Refund unused time");
  await page.getByText("Save quote").click();
  await expect(page.getByText("Awaiting acceptance")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#commercial-print")).toBeVisible();
  await expect(page.locator("#root")).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
