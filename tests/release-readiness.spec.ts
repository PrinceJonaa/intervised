import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { hasPictogram } from "../src/editorialText";

test("Release route inventory, redirects, response policies and private shells", async ({
  request,
}) => {
  const paths = readdirSync("dist", {
    recursive: true,
    encoding: "utf8",
  }).filter((f) => f.endsWith(".html"));
  const sitemap = readFileSync("dist/sitemap.xml", "utf8");
  for (const file of paths) {
    const path = file === "index.html" ? "/" : "/" + file.slice(0, -5);
    const r = await request.get(path, { maxRedirects: 0 });
    expect(r.status(), path).toBe(200);
    const html = await r.text();
    expect(html, path).toBe(readFileSync("dist/" + file, "utf8"));
    expect(hasPictogram(html), path).toBe(false);
    const h = r.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    if (path !== "/systems/rhythm-cut/workspace")
      expect(h["permissions-policy"]).toContain("camera=()");
    if (["/account", "/academy/workspace"].includes(path)) {
      expect(html).toContain("noindex");
      expect(sitemap).not.toContain(path + "</loc>");
    }
  }
  const redirects = JSON.parse(readFileSync("vercel.json", "utf8")).redirects;
  for (const rule of redirects) {
    if (rule.has) {
      expect(rule.destination).toBe("https://www.intervised.com/:path*");
      continue;
    }
    const sample = rule.source.startsWith("/blog")
      ? "sonic-architecture-for-worship"
      : "sample";
    const url = rule.source.replace(":path*", sample).replace(":id", "member");
    const r = await request.get(url, { maxRedirects: 0 });
    expect(r.status(), url).toBe(rule.permanent ? 308 : 307);
    const target = rule.destination.replace(":path*", sample);
    expect(r.headers().location).toBe(target);
    expect(
      (await request.get(target, { maxRedirects: 0 })).status(),
      target,
    ).toBe(200);
  }
});
test("Visible controls remain text or SVG across compact public and member pages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of [
    "/",
    "/about",
    "/photography",
    "/academy",
    "/academy/workspace",
    "/account",
    "/lab",
    "/systems/rhythm-cut",
    "/catalog",
  ]) {
    await page.goto(route);
    await page.locator("h1").waitFor();
    await page.evaluate(() => document.fonts.ready);
    expect(hasPictogram(await page.locator("body").innerText()), route).toBe(
      false,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      route,
    ).toBeLessThanOrEqual(321);
  }
});

test("Compact actions fit above the mobile dock and keep touch targets", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [route, selector] of [
    ["/academy", ".study-grid .button"],
    ["/lab", ".fb-controls button"],
    ["/systems", ".rc-feature .button"],
    ["/booking", ".ced-booking-service:first-child"],
    ["/services", ".filters .tabs a"],
  ]) {
    await page.goto(route);
    const actions = page.locator(selector);
    await expect(actions.first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const dock = await page.locator(".mobile-nav").boundingBox();
    expect(dock).toBeTruthy();
    for (const action of [page.getByLabel("Open menu"), ...await actions.all()]) {
      const box = await action.boundingBox();
      expect(box?.height, route).toBeGreaterThanOrEqual(44);
      expect(box?.width, route).toBeGreaterThanOrEqual(44);
      expect(box!.y + box!.height, route).toBeLessThanOrEqual(dock!.y);
    }
  }
});
