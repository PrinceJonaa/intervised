import { test, expect } from "@playwright/test";
for (const width of [320, 1440])
  test("Owner tasks and inquiry at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    const dashboard = {
      people: [{ id: "member", label: "Ana", active: 1, version: 1 }],
      projects: [] as object[],
      messages: [
        {
          id: "test",
          name: "Example",
          received_at: "2026-12-01",
          status: "new",
          service: "custom",
          version: 0,
        },
      ],
      stats: { photos: 1, ready: 2, samples: 1 },
      events: [],
      storage: true,
    };
    await page.route("**/api/session", (route) => {
      const d = route.request().postDataJSON();
      if (d.operation === "project")
        dashboard.projects.push({
          id: d.id,
          version: 1,
          member: "member",
          phase: "Active",
          title: d.title,
          details: d.details,
        });
      return route.fulfill({
        json:
          d.action === "status"
            ? { signedIn: true, owner: true, editor: true, reviewer: true }
            : d.action === "logout"
              ? { signedIn: false }
              : d.operation === "readInquiry"
                ? { details: "Please mix the session" }
                : dashboard,
      });
    });
    await page.goto("/account");
    await page.getByText("Continue with studio account").click();
    await page.getByText("New inquiries").click();
    await page.getByText(/Example · custom/).click();
    await page.getByText("Read inquiry").click();
    await expect(page.getByText("Please mix the session")).toBeVisible();
    const hub = page.locator(".owner-hub");
    const tab = async (name: string) => {
      await hub.getByRole("button", { name, exact: true }).click();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    };
    await tab("Projects");
    await page.getByLabel("Project lead").selectOption("Ana");
    await page.getByLabel("Project title").fill("Studio recording");
    await page.getByLabel("Scope and deliverables").fill("Stereo mix");
    await page.getByText("Save project").click();
    await expect(page.getByText("Studio recording · Active")).toBeVisible();
    for (const name of [
      "People",
      "Assignments",
      "Media",
      "Academy",
      "Activity",
      "Overview",
    ])
      await tab(name);
    await page.getByText("Sign out of studio").click();
    await expect(hub).toHaveCount(0);
  });
