import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 320, height: 720 }, reducedMotion: "reduce" });
test("filters preserve typing, focus and history", async ({ page }) => {
  await page.goto("/services");
  await page.getByLabel("Search services").click();
  await page.getByLabel("Search services").pressSequentially("form");
  await expect(page.getByLabel("Search services")).toHaveValue("form");
  await page.goto("/catalog/beats");
  await page.getByLabel("Search music").click();
  await page.getByLabel("Search music").pressSequentially("rain");
  await page.getByLabel("BPM").selectOption("150");
  await expect(page.getByRole("status")).toHaveText("No matching releases");
  await page.getByLabel("BPM").selectOption("138");
  const pack = page.getByRole("link", { name: /Step Dad Open pack/ });
  await expect(page.locator(".record-sleeve").filter({ has: pack })).toContainText("December Rain");
  await pack.click();
  await expect(page.locator("h1")).toHaveText("Step Dad");
  await page.goBack();
  await expect(pack).toBeFocused();
  await expect(page.getByLabel("Search music")).toHaveValue("rain");
});
test("shareable photo, zoom, credited subject and dismissal", async ({
  page,
}) => {
  await page.goto("/photography?photo=band-stoop");
  await page.getByText("Zoom in").click();
  await expect(page.locator(".zoomed")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/photo=mural-portrait/);
  await page.keyboard.press("ArrowLeft");
  await expect(
    page.getByRole("link", { name: /Featured artists/ }),
  ).toHaveAttribute("href", "/about?profile=black-boy-band");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/photography$/);
});
test("historical component stays local and public pages fit 320", async ({
  page,
}) => {
  await page.goto("/about?profile=isms");
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  await page.getByText("Test nested route").click();
  await expect(
    page.getByRole("button", { name: "Shop", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/profile=isms/);
  for (const path of [
    "/work",
    "/catalog",
    "/catalog/beats",
    "/catalog/product/step-dad",
    "/photography",
    "/work-with-us",
    "/services/portrait-photography",
    "/services/short-form-video-editing",
  ]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      path,
    ).toBeLessThanOrEqual(320);
  }
});

test("archive derivatives decode, match their originals and flag near duplicates", async ({
  page,
}) => {
  await page.goto("/photography");
  const issues = await page
    .locator(".editorial-frames img")
    .evaluateAll(async (images) => {
      const canvas = document.createElement("canvas");
      const block = 16;
      canvas.width = 9 * block;
      canvas.height = 8 * block;
      const ctx = canvas.getContext("2d")!;
      // Average fine texture before comparing 1440px originals with 700px previews.
      ctx.imageSmoothingQuality = "high";
      async function fingerprint(src: string) {
        const img = new Image();
        img.src = src;
        await img.decode();
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const cells = new Float64Array(72);
        for (let y = 0; y < canvas.height; y++) {
          for (let x = 0; x < canvas.width; x++) {
            const i = 4 * (y * canvas.width + x);
            cells[Math.floor(y / block) * 9 + Math.floor(x / block)] +=
              pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;
          }
        }
        return Array.from({ length: 64 }, (_, i) => {
          const p = i + Math.floor(i / 8);
          return cells[p] > cells[p + 1];
        });
      }
      const distance = (a: boolean[], b: boolean[]) =>
        a.filter((v, i) => v !== b[i]).length;
      const seen = new Map<string, boolean[]>(),
        issues: string[] = [];
      for (const el of images) {
        const src = (el as HTMLImageElement).src;
        const sig = await fingerprint(src);
        if (
          distance(
            sig,
            await fingerprint(src.replace("-small.webp", ".webp")),
          ) > 12
        )
          issues.push("variant mismatch " + src);
        for (const [other, hash] of seen)
          if (distance(sig, hash) <= 5)
            issues.push("review pair " + src + " " + other);
        seen.set(src, sig);
      }
      return issues;
    });
  expect(issues).toEqual([]);
});
test("prerender supports browsing without scripts", async ({ browser }) => {
  const p = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 740 },
  });
  await p.goto("/");
  await p.getByRole("link", { name: "Explore photography" }).click();
  await expect(p.locator(".editorial-frames img")).toHaveCount(48);
  await p
    .getByRole("navigation", { name: "Mobile primary" })
    .getByText("Catalog")
    .click();
  await p.getByRole("link", { name: /Step Dad Open pack/ }).click();
  await expect(p.getByText("Download full pack")).toHaveAttribute(
    "href",
    "/beats/step-dad-mp3-pack.zip",
  );
  await p.close();
});

test("Series links preserve context and the former flower-wall URL", async ({
  page,
}) => {
  await page.goto("/photography?photo=floral-portrait");
  await expect(page.locator(".viewer img")).toHaveAttribute(
    "src",
    "/photos/curated-s-genesis-gaze.webp",
  );
  await page.keyboard.press("Escape");
  for (const [series, count] of [
    ["Genesis", 10],
    ["Mel", 7],
    ["The Rose", 7],
    ["Jona & Reina", 3],
    ["Studio archive", 14],
    ["Artwork", 7],
  ] as const) {
    await page.getByRole("button", { name: series, exact: true }).click();
    await expect(page.locator(".editorial-frames img")).toHaveCount(count);
  }
  await page.locator(".editorial-frames button").first().click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/series=Artwork$/);
  await expect(page.locator(".editorial-frames img")).toHaveCount(7);
});
test("Home and Work have separate edits and After Dark plays on demand", async ({
  page,
}) => {
  const seen = new Set<string>();
  for (const route of ["/", "/work"]) {
    await page.goto(route);
    await page.locator(".collection").scrollIntoViewIfNeeded();
    const images = page.locator(".archive-item img");
    await expect(images.first()).toHaveAttribute("src", /webp/);
    for (const src of await images.evaluateAll((nodes) =>
      nodes.map((n) => (n as HTMLImageElement).src),
    )) {
      expect(seen.has(src)).toBe(false);
      seen.add(src);
    }
  }
  await page.getByRole("button", { name: /Play After Dark/ }).click();
  const video = page.locator("dialog video");
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime))
    .toBeGreaterThan(0.1);
  await expect(video).toHaveJSProperty("duration", 12);
});
