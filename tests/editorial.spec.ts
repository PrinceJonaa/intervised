import { test, expect } from "@playwright/test";
test("Editor checks preview, approves and rolls back on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await page.route("**/api/session", (r) =>
    r.fulfill({ json: { signedIn: true, editor: true, items: [] } }),
  );
  const record = {
    id: "sample",
    version: 0,
    title: "Session portrait",
    alt: "Studio",
    decision: "pending",
    score: 0,
    position: 1,
  };
  await page.route("**/api/media", (r) => {
    const data = r.request().postDataJSON();
    if (data.action === "inspect")
      return r.fulfill({ contentType: "image/jpeg", body: "sample" });
    if (data.action !== "queue") {
      expect(data.version).toBe(record.version);
      record.version++;
      record.decision = data.action;
      record.score = 96;
    }
    return r.fulfill({ json: { items: [record] } });
  });
  await page.goto("/account");
  await page.getByText("Continue with studio account").click();
  await page.getByText("Load photo queue").click();
  await page.getByText("View preview").click();
  await page.getByLabel("Editorial score").fill("96");
  await page
    .getByLabel("Review notes and clearance references")
    .fill("Clearance reference 22");
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.getByText("Approve for staging").click();
  await page.getByText("Stage placement").click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByText("Remove from staging").click();
  await expect(page.getByText(/rollback · 96/)).toBeVisible();
});
