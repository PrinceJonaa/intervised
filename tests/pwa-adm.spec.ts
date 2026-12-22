import { test, expect } from "@playwright/test";

test("PWA manifest, icons, offline fallback, and service worker serve cleanly", async ({
  page,
  request,
}) => {
  const manifestRes = await request.get("/manifest.webmanifest");
  expect(manifestRes.status()).toBe(200);
  const manifest = await manifestRes.json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
  for (const icon of manifest.icons) {
    const iconRes = await request.get(icon.src);
    expect(iconRes.status()).toBe(200);
  }

  const swRes = await request.get("/sw.js");
  expect(swRes.status()).toBe(200);
  expect(await swRes.text()).toContain("intervised-free-mp3-v1");

  const offlineRes = await request.get("/offline.html");
  expect(offlineRes.status()).toBe(200);
  expect(await offlineRes.text()).toContain("You are offline");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/manifest.webmanifest",
  );
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    "href",
    "/icons/apple-touch-icon.png",
  );

  const installBtn = page.getByRole("button", { name: "Install app" });
  await expect(installBtn).toBeVisible();
  await installBtn.click();
  await expect(page.getByText("Install Intervised")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("Account page exposes Install app control cleanly on mobile 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/account");
  await expect(page.getByRole("button", { name: "Install app" }).first()).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
