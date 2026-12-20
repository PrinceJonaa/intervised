import { test, expect } from "@playwright/test";
test("Mobile clips are loaded on demand and cleared on close", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.route("**/api/session", (r) =>
    r.fulfill({ json: { signedIn: true, items: [] } }),
  );
  let loads = 0;
  await page.route("**/api/media", (r) => {
    if (
      r.request().headers()["content-type"].includes("json") &&
      r.request().postDataJSON().action === "playClip"
    ) {
      loads++;
      return r.fulfill({
        path: "public/proof/black-boy-band.mp4",
        contentType: "video/mp4",
      });
    }
    return r.fulfill({
      json: {
        items: [
          { title: "Band", checksum: "x", mime: "video/mp4", bytes: 14892 },
        ],
      },
    });
  });
  await page.goto("/account");
  await page.getByText("Continue with studio account").click();
  await page.getByRole("button", { name: "Media", exact: true }).click();
  const toggle = page.getByText("Private audio and video");
  await toggle.click();
  await page.getByLabel("Clip title").fill("Band");
  await page
    .locator("[name=clip]")
    .setInputFiles("public/proof/black-boy-band.mp4");
  await page.getByText("Save private clip").click();
  await expect(page.getByText("Load player")).toBeVisible();
  expect(loads).toBe(0);
  await page.getByText("Load player").click();
  const video = page.locator('video[aria-label="Band"]');
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).readyState))
    .toBeGreaterThan(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await toggle.click();
  await expect(video).toHaveCount(0);
});
