import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

for (const width of [320, 390, 1440]) {
  test("Academy instrument practice and teaching handoff at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/academy");
    await expect(page.locator(".instrument-lesson")).toHaveCount(0);
    await page.getByRole("button", { name: "Education" }).click();
    const lesson = page.locator(".instrument-lesson");
    await expect(lesson.getByText("Meet your violin")).toBeVisible();
    await lesson.getByText("Explore open strings").click();
    for (const note of ["G", "E", "A", "D"]) {
      await lesson.getByRole("button", {name: "Play open " + note}).press("Enter");
    }
    await expect(lesson.getByRole("status")).toContainText("4 of 4 explored");
    await expect(lesson.getByRole("status")).not.toContainText("Audio unavailable");
    await lesson.getByText("Review the violin hold").click();
    await lesson.getByText("Explore open strings").click();
    await expect(lesson.getByRole("status")).toContainText("4 of 4 explored");
    await lesson.getByText("Try the bow hold").click();
    await expect(lesson.getByRole("heading", { name: "Find a soft bow hold" })).toBeFocused();
    await expect(lesson.getByText("Curve your right thumb.")).toBeVisible();
    await expect(lesson.getByText("Let your fingers drape.")).toBeVisible();
    await expect(lesson.getByText("Round your pinky.")).toBeVisible();
    await lesson.getByText("Take a break and retry").press("Enter");
    await expect(lesson.getByText("Let go and try again")).toBeFocused();
    await lesson.getByText("Practice the hold again").click();
    await lesson.getByText("Back to open strings").click();
    await expect(lesson.getByRole("status")).toContainText("4 of 4 explored");
    await lesson.getByText("Try the bow hold").click();
    await lesson.getByText("Take a break and retry").click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await lesson.getByText("Try soft and loud").click();
    await expect(lesson.getByText("Can you play softly and loudly?")).toBeFocused();
    await expect(lesson.getByText(/Dynamics and vibrato/)).toHaveCount(0);
    const examples = lesson.getByRole("group", {name: "Compare sounds"});
    await examples.getByRole("button", {name: "Soft"}).press("Enter");
    await expect(lesson.getByRole("status")).toHaveText(/^A quiet D/);
    await examples.getByRole("button", {name: "Loud"}).click();
    await expect(lesson.getByRole("status")).toHaveText(/^A stronger D/);
    await lesson.getByText("Next, find D and A").click();
    const start = lesson.getByText("Practice without labels");
    await start.click();
    await lesson.getByRole("button", {name: "string 1"}).click();
    await expect(lesson.getByText(/You chose G/)).toBeVisible();
    await lesson.getByRole("button", {name: "string 2"}).press("Enter");
    await expect(lesson.getByText("1 of 2 found")).toBeVisible();
    await lesson.getByRole("button", {name: "Piano"}).click();
    await start.click();
    await lesson.getByText("Show notes").click();
    await expect(lesson.getByRole("button", {name: "white key 2, D"})).toBeVisible();
    await lesson.getByText("Hide notes").click();
    await lesson.getByRole("button", {name: "white key 2"}).click();
    await lesson.getByRole("button", {name: "white key 6"}).click();
    await expect(lesson.getByText("2 of 2 found")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.reload();
    await expect(lesson.getByText("1 of 2 found")).toBeVisible();
    await lesson.getByRole("button", {name: "string 3"}).click();
    await lesson.getByText(/Dynamics and vibrato/).click();
    for (const label of ["Crescendo", "Decrescendo", "Steady", "Vibrato"]) {
      await examples.getByRole("button", {name: label, exact: true}).click();
    }
    await expect(lesson.getByRole("status")).toContainText("pitch moves slightly");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await lesson.getByText("Try teaching it").click();
    await expect(page.getByRole("heading", {name: "Teach one technique"})).toBeInViewport();
    await lesson.getByText("Start over").click();
    await expect(start).toBeVisible();
    await lesson.getByRole("button", {name: "Piano"}).click();
    await expect(lesson.getByText("2 of 2 found")).toBeVisible();
    if (width === 390) {
      const audit = await new AxeBuilder({page}).include(".instrument-lesson")
        .withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
      expect(audit.violations.map(v => v.id)).toEqual([]);
    }
  });
}
