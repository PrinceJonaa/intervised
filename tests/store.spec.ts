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
    if (width < 761) await page.locator(".service-dock button").click();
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

test("Mobile repair keeps proof and details through checkout without leaving Services", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route("**/api/session", (route) => {
    const data = route.request().postDataJSON();
    expect(data.op).toBe("buy");
    expect(data.slug).toBe("mobile");
    expect(data.total).toBe("9900");
    return route.fulfill({
      status: 503,
      json: { error: "Test checkout received" },
    });
  });
  await page.goto("/services/website-bug-fix");
  await page.locator(".variant select").selectOption("mobile");
  const button = page.locator(".service-dock button");
  await expect(button).toBeInViewport();
  await expect(button).toContainText("$99");
  await button.click();
  const sheet = page.getByRole("dialog", { name: "Checkout" });
  await sheet.getByLabel("Name", { exact: true }).fill("Test Client");
  await sheet.getByLabel("Email").fill("client@example.org");
  await sheet.getByText("Close", { exact: true }).click();
  await button.click();
  await expect(sheet.getByLabel("Name", { exact: true })).toHaveValue(
    "Test Client",
  );
  await sheet.getByRole("checkbox").check();
  await sheet.getByRole("button", { name: /with Square/ }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Test checkout received");
  await expect(page).toHaveURL(/services\/website-bug-fix\?item=mobile/);
});
test("Weekday windows and a weekend request without a payment", async ({
  page,
}) => {
  await page.goto("/availability");
  await page.getByRole("button", { name: "Next week" }).click();
  await expect(page.locator(".week-day")).toHaveCount(7);
  await expect(page.locator(".slots a")).toHaveCount(50);
  await expect(page.locator(".week-day").first()).toContainText("7:00 PM");
  await expect(
    page.getByRole("button", { name: "Request a time" }),
  ).toHaveCount(2);
  await page.getByRole("button", { name: "Request a time" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Preferred time").fill("11:00");
  await dialog.getByLabel("Name", { exact: true }).fill("Weekend Test");
  await dialog.getByLabel("Email").fill("example@example.org");
  await dialog.getByText("Send request").click();
  await expect(page.getByText(/Request received · IV-/)).toBeVisible();
});

test("Cover artwork disclosures use drawn chevrons instead of native markers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/services/artwork?item=cover");
  for (const label of ["What we’ll need", "Payment and revisions"]) {
    const summary = page.locator("summary").filter({ hasText: label });
    await expect(summary).toHaveCSS("list-style-type", "none");
    await expect(summary).toHaveCSS("display", "block");
    const chevron = () =>
      summary.evaluate((el) => getComputedStyle(el, "::before").transform);
    const closed = await chevron();
    expect(closed).not.toBe("none");
    await summary.click();
    await expect(summary.locator("..")).toHaveJSProperty("open", true);
    expect(await chevron()).not.toEqual(closed);
    await summary.press("Enter");
    await expect(summary.locator("..")).toHaveJSProperty("open", false);
  }
});
