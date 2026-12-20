import { test, expect } from "@playwright/test";
test("mobile private photo preparation and retry", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/api/session", (r) =>
    r.fulfill({ json: { signedIn: true, items: [] } }),
  );
  let count = 0;
  await page.route("**/api/media", (r) => {
    const bytes = r.request().postDataBuffer()!;
    expect(bytes.toString("latin1")).toContain('filename="preview.jpg"');
    expect(bytes.toString("latin1")).toContain('filename="thumbnail.jpg"');
    if (!count++) return r.abort();
    return r.fulfill({
      json: {
        items: [{ title: "Studio", checksum: "a", bytes: 340, state: "draft" }],
      },
    });
  });
  await page.goto("/account");
  await page.getByText("Continue with studio account").click();
  await page.getByRole("button", { name: "Media", exact: true }).click();
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 320;
    return c.toDataURL().split(",")[1];
  });
  await page.locator("input[name=original]").setInputFiles({
    name: "studio.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await page.getByLabel("Photo title").fill("Studio");
  await page.getByLabel("Image description").fill("Studio test");
  const save = page.getByText("Save private photo");
  await save.click();
  await expect(page.getByText(/Connection interrupted/)).toBeVisible();
  await save.click();
  await expect(page.getByText("Request portfolio review")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
