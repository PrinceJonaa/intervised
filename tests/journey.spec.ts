import { titles } from "../src/discovery";
import { test, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { catalog as seed } from "../src/catalog.ts";
const base = "http://127.0.0.1:3432";
async function fill(page: Page) {
  await page.getByLabel("Your name").fill("Preview user");
  await page.getByLabel("Email address").fill("preview@example.test");
  await page
    .locator("textarea")
    .fill("The menu is hard to open on a small phone.");
}
for (const width of [390, 1440])
  test(
    "§2–6 three interactions and D1 receipt, " + width,
    async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        hasTouch: width < 500,
        isMobile: width < 500,
        reducedMotion: "reduce",
      });
      const page = await context.newPage(),
        resources: string[] = [],
        errors: string[] = [];
      page.on("request", (r) => resources.push(r.url()));
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("/");
      await expect(
        page.getByRole("link", { name: "Services & pricing" }),
      ).toBeInViewport();
      await expect(
        page
          .locator(".transport")
          .getByRole("link", { name: "View our work" }),
      ).toBeInViewport();
      await expect(page.locator(".cards a")).toHaveCount(4);
      const action = width < 500 ? "tap" : "click";
      await page.getByRole("link", { name: "Services & pricing" })[action]();
      await page.getByRole("link", { name: /Website bug fix/ })[action]();
      await page.getByRole("link", { name: "Request custom work" })[action]();
      await expect(page.getByLabel("Issue details")).toBeVisible();
      await expect(page).toHaveURL(/request\/website-bug-fix/);
      await page.goBack();
      await expect(page.locator("h1")).toHaveText("Website bug fix");
      await page.goForward();
      await expect(page.getByLabel("Issue details")).toBeVisible();
      await page.getByRole("button", { name: "Submit request" })[action]();
      await expect(page.getByLabel("Your name")).toBeFocused();
      await fill(page);
      await page.getByRole("button", { name: "Submit request" })[action]();
      await expect(page.getByRole("status")).toContainText(/IV-[A-F0-9]{12}/);
      expect(
        resources.filter((u) =>
          /\.mp4|Lab-|Workspace-|Field-|Academy-|Journal-|Admin-|three\.js|webgl|\.mp3|\/api\/admin/i.test(
            u,
          ),
        ),
      ).toEqual([]);
      expect(errors).toEqual([]);
      await context.close();
    },
  );
test("catalog search, empty state, direct detail pages and divisions", async ({
  page,
}) => {
  await page.goto("/services");
  await expect(page.locator(".card")).toHaveCount(seed.length);
  await page.getByLabel("Search services").fill("zzzzzz");
  await page.getByText("Clear all filters").click();
  await page
    .getByRole("navigation", { name: "Filter by division" })
    .getByText("Visuals")
    .click();
  await expect(page.locator(".card")).toHaveCount(seed.filter(x=>x.division==="Visuals").length);
  for (const s of seed) {
    await page.goto("/services/" + s.slug);
    await expect(page.locator("h1")).toHaveText(titles[s.slug] || s.name);
    await expect(page.locator(".price-now")).toContainText("$")
    await expect(page.locator(".service-pay .button")).toHaveCount(1)
    await expect(page.getByText("See prices and book")).toHaveCount(0)
  }
});
test("session, custom project and contact", async ({ page }) => {
  for (const url of [
    "/request/recording-session",
    "/request/custom",
    "/contact",
  ]) {
    await page.goto(url);
    await fill(page);
    if (url.endsWith("session"))
      await page.getByLabel("Preferred date and time").fill("Friday 7 pm");
    if (url.endsWith("custom"))
      await page.getByLabel("Budget (optional)").fill("To be agreed");
    await page.locator("form .button").click();
    await expect(page.locator("h1")).toHaveText("Request received.");
  }
});
test("legacy redirects and journal preserve attribution", async ({ page }) => {
  for (const [url, expected] of [
    ["/team", "/about"],
    ["/blog", "/journal"],
    ["/booking", "/booking"],
  ]) {
    await page.goto(url);
    await expect(page).toHaveURL(base + expected);
  }
  for (const [slug, author] of [
    ["the-theology-of-automation", "Prince Jona"],
    ["sonic-architecture-for-worship", "Reina Hondo"],
  ]) {
    await page.goto("/blog/" + slug);
    await expect(page).toHaveURL(base + "/journal/" + slug);
    await expect(page.locator("article")).toContainText(author);
  }
});
test("reel plays on demand, supports pause, Escape and failed media", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Play reel/ }).click();
  await expect
    .poll(() =>
      page
        .locator("dialog video")
        .evaluate((v) => (v as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0.05);
  await page
    .locator("dialog video")
    .evaluate((v) => (v as HTMLVideoElement).pause());
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog video")).toHaveCount(0);
  await page.route("**/reel.mp4", (route) => route.abort());
  await page.reload();
  await page.getByRole("button", { name: /Play reel/ }).click();
  await expect(page.getByText("Download the reel")).toBeVisible();
});
test("keyboard menu, Lab, return, reduced motion and mobile overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await page.getByLabel("Open menu").focus();
  await page.keyboard.press("Enter");
  await page
    .getByRole("navigation", { name: "Explore" })
    .getByText("Lab",{exact:true})
    .click();
  await page.getByRole("button", { name: "Experiments", exact: true }).click();
  await page.getByRole("button", { name: "Hear original" }).click();
  await page.getByRole("button", { name: "Hear filtered" }).click();
  await page.getByText("Return to studio").click();
  await expect(page).toHaveURL(base + "/");
  for (const path of [
    "/",
    "/lab",
    "/field",
    "/work",
    "/work/studio-signal",
    "/work/black-boy-band",
    "/beats",
    "/services",
    "/services/recording-session",
    "/request/custom",
    "/about",
    "/academy",
    "/careers",
    "/journal",
    "/contact",
    "/privacy",
    "/terms",
  ]) {
    await page.goto(path);
    await page.waitForSelector("h1");
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      path,
    ).toBeLessThanOrEqual(360);
  }
});
test("axe automated WCAG A/AA journey scans", async ({ page }) => {
  for (const path of [
    "/",
    "/services",
    "/work",
    "/beats",
    "/services/website-bug-fix",
    "/request/website-bug-fix",
    "/request/custom",
  ]) {
    await page.goto(path);
    await page.waitForSelector("h1");
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect
      .soft(
        result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        path,
      )
      .toEqual([]);
  }
});

test("pre-rendered pages, official logo and safe failure recovery", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("header .brand img")).toHaveAttribute(
    "src",
    "/intervised-night.svg",
  );
  for (const path of [
    "/services",
    "/request/custom",
    "/journal/the-theology-of-automation",
    "/contact",
  ]) {
    const html = await (await page.goto(path))!.text();
    expect(html).toContain('data-path="' + path + '"');
    expect(html).toContain("<h1");
    await page.waitForLoadState("networkidle");
  }
  await fill(page);
  await page.route("**/api/intake", async (route) =>
    route.fulfill({
      status: 502,
      contentType: "text/html",
      body: "Service unavailable",
    }),
  );
  await page.locator("form .button").click();
  await expect(page.getByRole("alert")).toContainText("Email the studio");
  await expect(page.getByLabel("Your name")).toHaveValue("Preview user");
  await expect(page.locator("form")).toHaveAttribute("aria-busy", "false");
  await page.unroute("**/api/intake");
  await page.locator("form .button").click();
  await expect(page.getByRole("heading", { name: "Request received." })).toBeFocused();
  await expect(page.getByRole("status")).toContainText(/IV-[A-F0-9]{12}/);
  expect(errors).toEqual([]);
});

test("Intervised gallery opens on demand, wraps with keys and restores focus", async ({
  page,
}) => {
  await page.goto("/");
  const open = page.getByRole("button", { name: "View Side by side" });
  await open.click();
  const viewer = page.getByRole("dialog", { name: /Intervised photography/ });
  const image = viewer.locator("img");
  await expect(image).toHaveAttribute("src", "/photos/curated-s-mel-duo.webp");
  await page.keyboard.press("ArrowLeft");
  await expect(image).toHaveAttribute("src", "/photos/night-sign.webp");
  await page.keyboard.press("ArrowRight");
  await viewer.getByLabel("Next photograph").click();
  await expect(image).toHaveAttribute(
    "src",
    "/photos/curated-s-genesis-closed-eyes.webp",
  );
  await image.evaluate((el) => (el as HTMLImageElement).decode());
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(open).toBeFocused();
  await page.getByRole("link", { name: "View all work" }).click();
  await expect(page).toHaveURL(base + "/work");
  await expect(
    page.getByRole("heading", { level: 1, name: "Selected work" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "View Flower-wall portrait" }).click();
  await expect(viewer).toContainText("Flower-wall portrait");
  await viewer.getByLabel("Close", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "View Flower-wall portrait" }),
  ).toBeFocused();
});

test("touch photo navigation and mobile gallery focus", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  await page.goto("/work");
  await page.getByRole("button", { name: "View Red stoop" }).tap();
  const img = page.locator(".viewer img");
  const pos = await img.boundingBox();
  if (!pos) throw new Error("Missing photograph");
  const session = await page.context().newCDPSession(page);
  const y = pos.y + pos.height / 2;
  for (const [i, dx] of [245, 200, 155, 100, 65].entries()) {
    await session.send("Input.dispatchTouchEvent", {
      type: i === 0 ? "touchStart" : "touchMove",
      touchPoints: [{ x: pos.x + dx, y }],
    });
  }
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(img).toHaveAttribute("src", "/photos/band-live.webp");
  await page.getByRole("button", { name: "Close", exact: true }).tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.close();
});

test("direct loads resolve the page without inline scripts under the hosting CSP", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  for (const path of ["/", "/services", "/work"]) {
    const response = await page.goto(path);
    expect(response?.headers()["content-security-policy"]).toContain(
      "script-src 'self'",
    );
    await expect(page.locator("script:not([src])")).toHaveCount(0);
    await expect(page.locator("h1")).toHaveCount(1);
    await page.getByLabel("Open menu").click();
    await expect(
      page.getByRole("navigation", { name: "Explore" }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test("Step Dad tracks stream on demand and download individually or as a pack", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("/beats");
  await expect(
    page.getByRole("heading", { name: "Step Dad", exact: true }),
  ).toBeVisible();
  expect(requests.some((url) => url.endsWith(".mp3"))).toBe(false);
  await page.getByRole("button", { name: "Play December Rain" }).click();
  await expect
    .poll(() =>
      page
        .locator("audio")
        .evaluate((a) => (a as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(0.05);
  await page.getByRole("button", { name: "Play Best Dream" }).click();
  await expect
    .poll(() =>
      page.locator("audio").evaluate((a) => (a as HTMLAudioElement).currentSrc),
    )
    .toContain("/beats/best-dream.mp3");
  await page.getByRole("button", { name: "Pause Best Dream" }).click();
  await expect
    .poll(() =>
      page.locator("audio").evaluate((a) => (a as HTMLAudioElement).paused),
    )
    .toBe(true);
  await page.getByRole("link",{name:"Free license and download"}).click();
  await page.getByLabel("Legal and artist name").fill("Test Artist");
  await page.locator(".shop input[type=email]").fill("artist@example.org");
  await page.locator(".shop input[type=checkbox]").check();
  await page.getByRole("button",{name:"Accept and download"}).click();
  await expect(page.locator(".receipt")).toContainText("Produced by Intervised");
  for (const [name, ends] of [
    ["Best Dream MP3", ".mp3"],
    ["Download full pack", ".zip"],
  ]) {
    const ready = page.waitForEvent("download");
    await page.getByRole("link", { name, exact: true }).click();
    const file = await ready;
    expect(file.suggestedFilename()).toMatch(new RegExp(ends + "$"));
    expect(await file.failure()).toBeNull();
  }
});

test("studio explainer, band film and gallery tile play on demand", async ({
  page,
}) => {
  for (const [path, button, duration] of [
    ["/", "Watch the studio explainer", 24],
    ["/work/black-boy-band", "Watch the Black Boy Band film", 12],
    ["/", "Play gallery session clip", 4],
  ] as const) {
    await page.goto(path);
    await expect(page.locator("dialog video")).toHaveCount(0);
    await page.getByRole("button", { name: button }).click();
    await expect
      .poll(() =>
        page
          .locator("dialog video")
          .evaluate((v) => (v as HTMLVideoElement).currentTime),
      )
      .toBeGreaterThan(0.05);
    expect(
      await page
        .locator("dialog video")
        .evaluate((v) => (v as HTMLVideoElement).duration),
    ).toBeCloseTo(duration, 0);
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog video")).toHaveCount(0);
  }
});
test("chapter posters and reel seeking stay synchronized with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".projection video,.ident")).toHaveCount(0);
  const preview = page.getByRole("group", { name: "Preview disciplines" });
  const start = await page
    .getByRole("link", { name: "Services & pricing" })
    .boundingBox();
  for (const [name, file] of [
    ["Visuals", "genesis-low-key"],
    ["Web", "heartz4sale"],
    ["Systems", "service-workflow"],
  ]) {
    const button = preview.getByRole("button", { name: new RegExp(name) });
    await button.focus();
    await button.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".backdrop")).toHaveAttribute(
      "src",
      new RegExp(file),
    );
  }
  expect(
    await page.getByRole("link", { name: "Services & pricing" }).boundingBox(),
  ).toEqual(start);
  await page.getByRole("button", { name: /Play reel/ }).click();
  const video = page.locator("dialog video");
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime))
    .toBeGreaterThanOrEqual(15);
  await video.evaluate((v) => (v as HTMLVideoElement).pause());
  await page.getByRole("dialog").getByRole("button", { name: /Web/ }).click();
  await expect(video).toHaveJSProperty("currentTime", 10);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Play reel/ })).toBeFocused();
});

test("cinema pauses offscreen, respects a manual pause and skips repeat intros", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".ident")).toHaveCount(0, { timeout: 3500 });
  const preview = page.locator(".projection video");
  await expect(preview).toHaveJSProperty("muted", true);
  await page.getByRole("button", { name: "Pause background" }).click();
  await expect(preview).toHaveCount(0);
  await page.locator(".chapters button").nth(2).hover();
  await expect(page.locator(".backdrop")).toHaveAttribute(
    "src",
    "/proof/heartz4sale.webp",
  );
  await expect(preview).toHaveCount(0);
  await page.getByRole("button", { name: "Resume background" }).click();
  await expect(preview).toHaveAttribute("src", "/proof/heartz4sale.mp4");
  await page.locator(".popular").scrollIntoViewIfNeeded();
  await expect(preview).toHaveCount(0);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.reload();
  await expect(page.locator(".projection video")).toHaveCount(1);
  await expect(page.locator(".ident")).toHaveCount(0);
});
test("data saver keeps a still and skips background media", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: Object.assign(new EventTarget(), { saveData: true }),
    }),
  );
  await page.goto("/");
  await page.locator(".chapters button").last().click();
  await expect(page.locator(".backdrop")).toHaveAttribute(
    "src",
    "/proof/service-workflow.webp",
  );
  await expect(page.locator(".projection video,.ident")).toHaveCount(0);
});
