import { test, expect } from "@playwright/test";
for (const width of [375, 1440])
  test("E12 checkout and available times " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/services");
    const tile = page.locator('a.card[href="/services/website-bug-fix"]');
    await expect(tile).toContainText("From $29");
    await tile.click();
    await expect(page.locator(".proof-viewer")).toContainText("320px");
    await page.locator(".variant select").selectOption("responsive");
    await expect(page.locator(".shop form")).toContainText("$199.00");
    await page.goto("/prices?item=identity");
    await page.getByText("Optional extras").click();
    await page.getByLabel(/Domain setup/).check();
    await page.getByRole("combobox", { name: "Payment" }).selectOption("50");
    await expect(page.locator(".pay-bar button")).toContainText("$117.00");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.goto("/availability");
    await page.getByRole("button", { name: "Next week" }).click();
    await page.locator(".slots a").first().click();
    await expect(page.locator(".shop-times [aria-pressed=true]")).toHaveCount(
      1,
    );
    await expect(page.locator(".pay-bar button")).toBeEnabled();
    await page.goto("/about");
    await expect(page.locator("#founders")).not.toContainText("ISMS");
    await expect(page.locator("#founders img").first()).toHaveAttribute(
      "src",
      "/photos/prince-jona.webp",
    );
  });
