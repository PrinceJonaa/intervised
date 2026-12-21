import { test, expect } from "@playwright/test";

for (const [project, scene, file] of [
  ["Black Boy Band", "Record shop", "shop"],
  ["Heartz4Sale", "Home to booking", "booking"],
]) {
  test("Explore " + project + " without leaving Work", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/work");
    const trigger = page.getByRole("button", { name: "Explore " + project });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: project });
    await dialog.getByRole("button", { name: scene }).click();
    const video = dialog.locator("video");
    await expect(video).toHaveAttribute("src", "/proof/" + file + ".mp4");
    await expect(video).toHaveJSProperty("paused", true);
    await video.evaluate((el: HTMLVideoElement) => el.play());
    await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await expect(page).toHaveURL(/\/work\/?$/);
  });
}
