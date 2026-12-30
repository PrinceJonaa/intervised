import { test, expect } from "@playwright/test";

for (const width of [320, 390, 1440]) {
  test("Academy and Systems preserve the practice path at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/academy");
    const tracks = page.getByRole("group", { name: "Practice tracks" });
    await tracks.getByText("Systems", { exact: true }).click();
    await expect(page).toHaveURL(/track=Systems/);
    const first = page.getByRole("checkbox").first();
    await first.check();
    await tracks.getByText("Visuals", { exact: true }).click();
    await expect(first).not.toBeChecked();
    await page.goBack();
    await expect(first).toBeChecked();
    await page.reload();
    await expect(first).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole("link", { name: "Try the retry demo" }).click();
    await expect(page).toHaveURL(/tool=retry/);
    const retry = page.getByRole("button", { name: "Retry same ID" });
    await expect(retry).toBeDisabled();
    await page.getByText("Simulate lost reply").click();
    await retry.click();
    const monitor = page.locator(".study-monitor");
    await expect(monitor.locator("b")).toHaveText(["2", "1"]);
    await page.getByText("Send new ID").click();
    await expect(monitor.locator("b")).toHaveText(["3", "2"]);
    await page.getByText("Reset demo").click();
    await expect(retry).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole("link", { name: /Academy.*Design a safe retry/ }).click();
    await expect(first).toBeChecked();
    await page.getByRole("button", { name: "Reset steps" }).click();
    await expect(first).not.toBeChecked();
  });
}

test("Tools keep direct destinations and support keyboard selection", async ({ page }) => {
  await page.goto("/systems?tool=unknown");
  await expect(page.getByText("Open RhythmCut")).toHaveAttribute("href", "/systems/rhythm-cut/workspace");
  await page.getByRole("button", {name: "Mix audio"}).press("Enter");
  await expect(page.getByText("Launch SoundCraft")).toHaveAttribute("href", "https://intervised-soundcraft.pages.dev");
  await page.getByRole("button", {name: "Find a service"}).click();
  await expect(page.getByRole("link", { name: "Find a service" })).toHaveAttribute("href", "/services");
});
