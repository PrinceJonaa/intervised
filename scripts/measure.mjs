import { chromium } from "playwright";
import { existsSync } from "node:fs";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const results = [];
for (const width of [390, 1440]) {
  const p = await browser.newPage({
    viewport: { width, height: 900 },
    hasTouch: width < 500,
    isMobile: width < 500,
  });
  await p.addInitScript(() => {
    window.stats = { lcpMs: null, layoutShiftSum: 0 };
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.stats.lcpMs = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (!e.hadRecentInput) window.stats.layoutShiftSum += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  for (const cache of ["cold", "warm"]) {
    await p.goto(process.env.URL || "http://127.0.0.1:4173/", {
      waitUntil: "networkidle",
    });
    await p.locator("h1").waitFor();
    await p.evaluate(() => document.fonts.ready);
    const stats = await p.evaluate(() => {
      const entries = [
        ...performance.getEntriesByType("navigation"),
        ...performance.getEntriesByType("resource"),
      ];
      return {
        ...window.stats,
        transferBytes: entries.reduce((a, e) => a + e.transferSize, 0),
        resources: entries.map((e) => new URL(e.name).pathname),
      };
    });
    results.push({ width, cache, ...stats });
  }
  await p.close();
}
console.log(
  JSON.stringify(
    {
      browser: browser.version(),
      environment:
        "Linux headless Chromium, loopback, no throttling, one navigation per condition, CSS viewport height 900. No percentile or field claims.",
      results,
    },
    null,
    2,
  ),
);
await browser.close();
