import { test, expect } from "@playwright/test";
test("Client reads terms, accepts exact revision and loses access on refresh", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  let accepted = false,
    revoked = false;
  await page.route("**/api/session", (route) => {
    const p = route.request().postDataJSON();
    if (p.action === "sign")
      accepted = p.confirm === "accept" && p.version === 2;
    return route.fulfill({
      json:
        p.action === "status"
          ? { signedIn: true }
          : {
              items: [],
              agreements: revoked
                ? []
                : [
                    {
                      receipt: "demo",
                      scope: "Studio mix",
                      terms: "Refund before booking",
                      total: 45000,
                      deposit: 25000,
                      net: 0,
                      bills: [],
                      version: 2,
                      revision: 2,
                      accepted,
                    },
                  ],
            },
    });
  });
  await page.goto("/account");
  await page.getByText("Continue with studio account").click();
  await page.getByRole("button", { name: "Client", exact: true }).click();
  const refresh = page.getByRole("button", { name: "Refresh my agreements" });
  await refresh.click();
  await expect(page.getByText("Refund before booking")).toBeVisible();
  await page.getByLabel(/I accept this scope/).check();
  await page.getByText("Accept test agreement").click();
  await expect(page.getByText("Acceptance recorded.")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  revoked = true;
  await refresh.click();
  await expect(page.getByText("Studio mix", { exact: true })).toHaveCount(0);
});
