import { chromium } from "playwright";
import { env } from "node:process";
import { log } from "node:console";
const browser = await chromium.launch({
  executablePath: env.CHROMIUM,
  args: env.SOFTWARE_GPU
    ? [
        "--enable-unsafe-webgpu",
        "--use-angle=swiftshader",
        "--enable-features=Vulkan",
        "--use-vulkan=swiftshader",
        "--disable-vulkan-surface",
      ]
    : [],
});
try {
  for (const width of [390, 1440])
    for (const gpu of [false, true]) {
      const phone = width === 390;
      const p = await browser.newPage({
        viewport: { width, height: 850 },
        hasTouch: phone,
        isMobile: phone,
        deviceScaleFactor: phone ? 3 : 1,
      });
      p.on("pageerror", (e) => log(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") log(m.text());
      });
      await p.addInitScript(() => {
        const frames = [];
        window.stats = { frames, cls: 0, lcp: 0 };
        for (const type of ["largest-contentful-paint", "layout-shift"])
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              if (type === "layout-shift") {
                if (!e.hadRecentInput) window.stats.cls += e.value;
              } else window.stats.lcp = e.startTime;
            }
          }).observe({ type, buffered: true });
        const start = performance.now();
        function sample(t) {
          if (!window.stats.ready && document.querySelector("canvas[data-fps]"))
            window.stats.ready = performance.now();
          if (t > start + 1100 && frames.length < 300) frames.push(t);
          if (t < start + 15000) requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      await p.goto(
        (env.URL || "http://127.0.0.1:4173/") + (gpu ? "" : "?effects=off"),
      );
      await p.waitForTimeout(4800);
      log(
        await p.evaluate(() => {
          const { frames, cls, lcp } = window.stats,
            canvas = document.querySelector("canvas");
          const intervals = frames
            .slice(1)
            .map((v, i) => v - frames[i])
            .sort((a, b) => a - b);
          const entries = [
            ...performance.getEntriesByType("navigation"),
            ...performance.getEntriesByType("resource"),
          ];
          const total = (items) =>
            items.reduce((a, r) => a + r.transferSize, 0);
          const initial = entries.filter((e) => !e.name.includes("/engine/"));
          const first = entries.find((e) => e.name.includes("/engine/"));
          const hero = document.querySelector(".photo-window img").currentSrc;
          const js = total(initial.filter((e) => e.name.endsWith(".js")));
          const css = total(initial.filter((e) => e.name.endsWith(".css")));
          const image = total(initial.filter((e) => e.name === hero));
          return {
            js,
            css,
            image,
            remaining: total(initial) - js - css - image,
            rendererStartupMs:
              window.stats.ready && first
                ? Math.round(window.stats.ready - first.startTime)
                : null,
            width: innerWidth,
            path: location.search || "adaptive",
            fpsCap: canvas?.dataset.fps || "CSS",
            p95: intervals[Math.ceil(intervals.length * 0.95) - 1],
            samples: intervals.length,
            cls,
            lcp,
            heap: performance.memory?.usedJSHeapSize,
            initial: total(entries.filter((e) => !e.name.includes("/engine/"))),
            renderer: total(entries.filter((e) => e.name.includes("/engine/"))),
            bitmap: canvas?.dataset.fps && [canvas.width, canvas.height],
            hero: document.querySelector(".photo-window img").currentSrc,
          };
        }),
      );
      if (gpu && (await p.locator("canvas[data-fps]").count())) {
        const destroyed = await p.evaluate(() => {
          const ctx = document.querySelector("canvas").getContext("webgpu"),
            device = ctx.getConfiguration?.()?.device;
          if (!device) return false;
          device.destroy();
          return true;
        });
        if (destroyed) {
          await p.waitForTimeout(2400);
          log("Recovered", await p.locator("canvas[data-fps]").count());
        }
        await p.getByText("Find a service", { exact: true }).first().click();
        await p.waitForURL("**/services");
        log(
          "Canvas after navigation",
          await p.locator("canvas.studio-light").count(),
        );
      }
      await p.close();
    }
} finally {
  await browser.close();
}
