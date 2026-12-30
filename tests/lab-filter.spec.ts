import { test, expect } from "@playwright/test";

for (const width of [320, 390, 1440]) {
  test("Lab compares tones and yields playback at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/lab");
    const bench = page.getByRole("region", { name: "High-pass filter experiment" });
    const slider = bench.getByRole("slider");
    const stop = bench.getByRole("button", { name: "Stop playback" });
    await expect(stop).toBeDisabled();
    await expect(slider).toHaveValue("85");
    await expect(bench).toContainText("-11.4 dB");
    await slider.press("End");
    await expect(slider).toHaveValue("800");
    await expect(bench).toContainText("-10.8 dB");
    await bench.getByRole("button", { name: "Reset" }).click();
    await expect(slider).toHaveValue("85");
    await bench.getByText("Hear original").click();
    await expect(bench.getByRole("status")).toHaveText("Playing original tones");
    await bench.getByText("Hear filtered").click();
    await expect(bench.getByText("Hear original")).toHaveAttribute("aria-pressed", "false");
    await expect(bench.getByRole("status")).toHaveText("Playing filtered tones");
    await slider.press("ArrowRight");
    await expect(slider).toHaveValue("90");
    await page.evaluate(() => window.dispatchEvent(new Event("studio-media")));
    await expect(stop).toBeDisabled();
    await bench.getByText("Hear original").click();
    await stop.click();
    await expect(stop).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole("button", { name: "Experiments", exact: true }).click();
    await page.getByRole("link", { name: "Try the high-pass filter" }).click();
    await expect(page).toHaveURL(/#listening$/);
  });
}

test("Lab keeps the comparison usable without Web Audio", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "AudioContext", { value: undefined }));
  await page.goto("/lab");
  const bench = page.getByRole("region", { name: "High-pass filter experiment" });
  await bench.getByText("Hear filtered").click();
  await expect(bench.getByRole("status")).toContainText("Audio unavailable");
  await bench.getByRole("slider").press("Home");
  await expect(bench.getByRole("slider")).toHaveValue("20");
  await expect(bench).toContainText("-0.2 dB");
});
