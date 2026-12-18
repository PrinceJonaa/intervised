import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log(e));
page.on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
for (const [width, height] of [
  [1440, 1024],
  [390, 844],
  [1024, 768],
  [768, 1000],
  [1280, 800],
]) {
  await page.setViewportSize({ width, height });
  await page.goto((process.env.URL || "http://127.0.0.1:4173") + "/");
  await page.waitForSelector("h1", { timeout: 5000 });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: ".local/screen" + width + ".png" });
}
await browser.close();
