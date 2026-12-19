import { test, expect } from "@playwright/test";
test("Mobile member workspace and logout", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.route("**/api/session", (r) => {
    const { action } = r.request().postDataJSON();
    return r.fulfill({
      json:
        action === "status"
          ? { signedIn: true }
          : action === "logout"
            ? { signedIn: false }
            : {
                items: [
                  {
                    id: "a",
                    kind: "Assignments",
                    title: "Mix check",
                    details: "Listen on another device",
                    progress: action === "advance" ? "In progress" : "Assigned",
                  },
                ],
              },
    });
  });
  await page.goto("/account");
  await page.getByText("Continue with studio account").click();
  await page.getByText("Start assignment").click();
  await expect(page.getByText("Mark ready for review")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await expect(page.getByText("Studio tools ↗")).toBeVisible();
  await page.getByText("Sign out of studio").click();
  await expect(page.getByText("Studio session ended.")).toBeVisible();
  await expect(page.getByText("My workspace")).toHaveCount(0);
});
