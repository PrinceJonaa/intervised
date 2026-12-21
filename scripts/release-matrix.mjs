// Local build only. Never send test data to a deployed API.
import { chromium, firefox, webkit } from "playwright";
import { preview } from "vite";
import { env } from "node:process";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { URL } from "node:url";
import { log } from "node:console";

// E10.03 full-bleed stage, expanded proof images and service rows.
const baseline = {
  390: {
    ".home-hero": [0, 70, 390, 766],
    ".home-projects": [21, 836, 347, 900],
    ".popular": [21, 1736, 347, 535],
    ".home-beats": [21, 2283, 347, 114],
    ".collection": [21, 2428, 347, 378],
    ".studio-pair": [21, 2806, 347, 445],
  },
  1440: {
    ".home-hero": [0, 101, 1440, 798],
    ".home-projects": [89, 899, 1263, 777],
    ".popular": [89, 1676, 1263, 601],
    ".home-beats": [89, 2289, 1263, 150],
    ".collection": [89, 2470, 1263, 558],
    ".studio-pair": [89, 3028, 1263, 500],
  },
};
const out = ".local/e09";
mkdirSync(out, { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4199, strictPort: true },
});
const origin = "http://127.0.0.1:4199",
  report = [];
const routes = [
  "/",
  "/work",
  "/photography",
  "/services",
  "/catalog",
  "/systems",
  "/lab",
  "/academy",
  "/academy/workspace",
  "/account",
];
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch(
      engine === chromium ? { executablePath: env.CHROMIUM } : {},
    );
    try {
      for (const width of [390, 1440]) {
        const page = await browser.newPage({
          viewport: { width, height: 900 },
          hasTouch: width === 390,
          reducedMotion: "reduce",
          serviceWorkers: "block",
        });
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.route("**/*", (r) => {
          const url = new URL(r.request().url());
          if (url.origin !== origin) return r.abort();
          if (url.pathname.startsWith("/api/"))
            return r.fulfill({ status: 403, json: {} });
          return r.continue();
        });
        await page.addInitScript(() => {
          window.sample = { lcp: null, shift: null };
          if (
            PerformanceObserver.supportedEntryTypes.includes(
              "largest-contentful-paint",
            )
          )
            new PerformanceObserver((l) => {
              window.sample.lcp = l.getEntries().at(-1).startTime;
            }).observe({ type: "largest-contentful-paint", buffered: true });
          if (
            PerformanceObserver.supportedEntryTypes.includes("layout-shift")
          ) {
            window.sample.shift = 0;
            new PerformanceObserver((l) => {
              for (const e of l.getEntries())
                if (!e.hadRecentInput) window.sample.shift += e.value;
            }).observe({ type: "layout-shift", buffered: true });
          }
        });
        const row = {
          engine: engine.name(),
          version: browser.version(),
          width,
        };
        for (const route of routes) {
          const res = await page.goto(origin + route, {
            waitUntil: route === "/" ? "networkidle" : "load",
          });
          assert.equal(res.status(), 200, route);
          await page.locator("h1").waitFor({ timeout: 6000 });
          await page.evaluate(() => document.fonts.ready);
          assert(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
            engine.name() + " overflow " + route + " at " + width,
          );
          if (route !== "/") continue;
          const data = await page.evaluate(
            (selectors) => ({
              geometry: Object.fromEntries(
                selectors.map((s) => {
                  const r = document.querySelector(s).getBoundingClientRect();
                  return [s, [r.x, r.y, r.width, r.height].map(Math.round)];
                }),
              ),
              paths: [
                ...new Set(
                  performance
                    .getEntriesByType("resource")
                    .map((e) => new URL(e.name).pathname),
                ),
              ],
              hero: document.querySelector(".home-hero img")?.currentSrc,
              ...window.sample,
            }),
            Object.keys(baseline[width]),
          );
          Object.assign(row, data);
          const bytes = {
            js: 0,
            css: 0,
            hero: 0,
            other: gzipSync(readFileSync("dist/index.html")).length,
          };
          for (const path of data.paths) {
            if (
              !/^\/[\w./-]+$/.test(path) ||
              path.includes("..") ||
              path.startsWith("/api/")
            )
              continue;
            const raw = readFileSync("dist" + path);
            const category = path.endsWith(".js")
              ? "js"
              : path.endsWith(".css")
                ? "css"
                : origin + path === data.hero
                  ? "hero"
                  : "other";
            bytes[category] +=
              category === "js" || category === "css" || path.endsWith(".svg")
                ? gzipSync(raw).length
                : raw.length;
          }
          const total = Object.values(bytes).reduce((a, b) => a + b, 0);
          row.bytes = { ...bytes, total };
          row.overBudget = Object.entries({
            js: 200000,
            css: 50000,
            hero: 250000,
            other: 100000,
            total: 600000,
          })
            .filter(([key, target]) => row.bytes[key] > target)
            .map(([k]) => k);
          // Trigger real deferred sections only after recording the cold payload.
          for (const selector of [
            ".home-projects .project-proof-background img",
            ".popular img",
            ".collection .archive-item img",
            ".studio-pair .film-card img",
          ]) {
            const first = page.locator(selector).first();
            await first.scrollIntoViewIfNeeded({ timeout: 5000 });
            await page.waitForFunction(
              (selector) => document.querySelector(selector)?.naturalWidth > 0,
              selector,
              { timeout: 6000 },
            );
          }
          await page.evaluate(async () => {
            await Promise.all(
              [...document.querySelectorAll("img[src]")]
                .filter(
                  (i) =>
                    i.getBoundingClientRect().left < innerWidth &&
                    i.getBoundingClientRect().right > 0,
                )
                .map((i) => i.decode()),
            );
            scrollTo({ top: 0, behavior: "instant" });
          });
          await page.screenshot({
            path: out + "/" + engine.name() + "-" + width + ".png",
            fullPage: true,
          });
          if (engine === chromium)
            for (const [s, values] of Object.entries(baseline[width]))
              values.forEach((v, i) =>
                assert(
                  Math.abs(data.geometry[s][i] - v) <= 4,
                  "Geometry drift " + s + " " + data.geometry[s],
                ),
              );
          if (width === 390) {
            await page.getByLabel("Open menu").click();
            await page.keyboard.press("Escape");
            await page.getByLabel("Open menu").waitFor();
          }
        }
        assert.deepEqual(errors, []);
        report.push(row);
        log(engine.name(), width, row.bytes, row.overBudget);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  writeFileSync(out + "/matrix.json", JSON.stringify(report, null, 2));
  await server.close();
}
