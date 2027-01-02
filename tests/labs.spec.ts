import { test, expect } from "@playwright/test";
import { labs, allScenes, takeaways } from "../src/labs";
test("Public experiments fit a narrow screen and compare without an account", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await page.route("**/api/session", (r) =>
    r.fulfill({ json: { signedIn: false } }),
  );
  expect(new Set(allScenes.map((s) => s.key)).size).toBe(allScenes.length);
  for (const lab of labs) {
    await page.goto("/academy?view=labs&lab=" + lab.id);
    for (const scene of allScenes.filter((s) => s.id === lab.id)) {
      await page.locator(".lab-jump select").selectOption(String(scene.index));
      await page.getByRole("slider", { name: scene.info[0] }).press("End");
      await expect(page.locator(".bench output")).toHaveText(
        scene.info[4].split("|").join(" / "),
      );
      await expect(page.locator(".bench")).toContainText(takeaways[scene.key]);
      await page.locator(".bench").getByText("Reset", { exact: true }).click();
      await expect(page.locator(".bench output")).toHaveText(
        scene.info[2].split("|").join(" / "),
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        scene.key,
      ).toBeLessThanOrEqual(320);
    }
  }
});
test("A local audio comparison keeps its file and never sends audio", async ({
  page,
}) => {
  const posts: string[] = [];
  await page.route("**/api/session", (r) => {
    posts.push(r.request().postDataJSON().op);
    return r.fulfill({ json: { signedIn: false } });
  });
  await page.goto("/academy?view=labs&lab=studio&section=3");
  const wav = Buffer.alloc(16044);
  wav.write("RIFF");
  wav.writeUInt32LE(16036, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(16000, 40);
  await page
    .locator(".ear input")
    .setInputFiles({ name: "silence.wav", mimeType: "audio/wav", buffer: wav });
  await page.getByRole("slider").press("End");
  await page.getByText("Play setting").click();
  await expect(page.locator(".ear small")).toContainText("Playing");
  await page.getByText("Compare original").click();
  await expect(page.getByText("Play setting")).toBeEnabled();
  expect(posts.every((op) => op === "load")).toBeTruthy();
});
