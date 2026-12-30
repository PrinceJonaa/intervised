import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

test("catalog categories and legacy product route preserve the existing pack", async ({
  page,
}) => {
  const audio: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith(".mp3")) audio.push(r.url());
  });
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Primary", exact: true })
    .getByRole("link", { name: "Catalog" })
    .click();
  await expect(page.locator("h1")).toHaveText("Catalog");
  await page.getByRole("link", { name: "Beat packs" }).click();
  await expect(page.locator("h1")).toHaveText("Beat packs");
  await page.getByRole("link", { name: /Step Dad/ }).click();
  await expect(page).toHaveURL(/\/catalog\/product\/step-dad$/);
  await expect(page.locator("h1")).toHaveText("Step Dad");
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Beat packs");
  await page.goto("/beats");
  await expect(page).toHaveURL(/\/catalog\/product\/step-dad$/);
  expect(audio).toEqual([]);
});

test("photography archive uses thumbnails, full viewer and keyboard focus", async ({
  page,
}) => {
  await page.goto("/photography");
  await expect(page.locator("h1")).toHaveText("Photography");
  await expect(page.locator(".editorial-frames .frame")).toHaveCount(48);
  const card = page.getByRole("button", { name: "View Red stoop" });
  await expect(card.locator("img")).toHaveAttribute(
    "src",
    "/photos/red-stoop-small.webp",
  );
  await card.click();
  await expect(page.getByRole("dialog").locator("img")).toHaveAttribute(
    "src",
    "/photos/red-stoop.webp",
  );
  await page.keyboard.press("Escape");
  await expect(card).toBeFocused();
});

test("mobile destinations, grouped menu and small-screen overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Mobile primary" });
  await expect(bar.getByRole("link", { name: "Home" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  for (const [name, heading] of [
    ["Work", "Selected work"],
    ["Catalog", "Catalog"],
    ["Systems", "Systems"],
    ["Account", "Account"],
    ["Home", "Sound. Image. Systems."],
  ]) {
    await bar.getByRole("link", { name, exact: true }).click();
    await expect(page.locator("h1")).toContainText(heading);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  }
  await page.getByLabel("Open menu").click();
  await expect(
    page.getByRole("navigation", { name: "Explore", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Open menu")).toBeFocused();
  for (const path of [
    "/catalog/beats",
    "/catalog/product/step-dad",
    "/photography",
    "/work-with-us",
  ]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      path,
    ).toBeLessThanOrEqual(320);
  }
});

test("desktop header keeps brand, navigation and project action separate", async ({
  page,
}) => {
  for (const width of [851, 900, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const [brand, nav, tools] = await Promise.all(
      ["header .brand", "header .nav", "header .tools"].map((s) =>
        page.locator(s).boundingBox(),
      ),
    );
    expect(
      brand!.x + brand!.width,
      "brand overlap at " + width,
    ).toBeLessThanOrEqual(nav!.x);
    expect(
      nav!.x + nav!.width,
      "tools overlap at " + width,
    ).toBeLessThanOrEqual(tools!.x);
  }
});

test("public systems launch actual tools, access stays honest", async ({
  page,
}) => {
  await page.goto("/systems");
  await page.getByRole("button", { name: "Mix audio" }).click();
  await expect(page.getByRole("link", { name: "Launch SoundCraft" })).toHaveAttribute("href", "https://intervised-soundcraft.pages.dev");
  await page.goto("/account");
  await expect(
    page.getByText(/Continue with studio account/),
  ).toBeVisible();
  await page.getByRole("link", { name: "Get project support" }).click();
  await expect(page).toHaveURL(/\/contact\?topic=Project/);
  await page.goto("/work-with-us");
  await page.getByRole("link", { name: "Learn and contribute" }).click();
  await expect(page).toHaveURL(/\/academy$/);
});

test("new public routes automate accessibility checks", async ({ page }) => {
  for (const path of [
    "/catalog",
    "/catalog/beats",
    "/catalog/product/step-dad",
    "/photography",
    "/systems",
    "/account",
    "/work-with-us",
  ]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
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
