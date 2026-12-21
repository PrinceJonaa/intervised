import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";

import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { questions } from "../src/academy";
test("Public Lab routes a DSP problem without loading private data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/lab");
  await page.getByRole("searchbox").fill("audio noise");
  await page.getByText("Hear filtered").click();
  await expect(page.getByText("85 Hz high-pass applied")).toBeVisible();
  await page.getByText("Pair with Dynamic compression").click();
  await expect(
    page.getByRole("heading", { name: "Dynamic compression" }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("nowherezz");
  await expect(page.getByText(/No close match/)).toBeVisible();
  await page.getByRole("searchbox").fill("automation");
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await expect(page.getByText("Private experiment log")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(scan.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
});
test("Academy on mobile · accept, inspect project knowledge and deny expired access", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  let phase = "Proposed",
    deny = false;
  await page.route("**/api/session", async (route) => {
    const req = route.request().postDataJSON();
    if (deny) return route.fulfill({ status: 403, json: {} });
    if (req.step === "Accept") {
      expect(req.data["Available hours"]).toBe("6");
      phase = "Accepted";
    }
    return route.fulfill({
      json: {
        people: [],
        projects: [
          {
            phase,
            id: "practice",
            lead: false,
            version: 1,
            events: [
              {
                step: "Propose",
                data: {
                  Objective: "Reduce vocal noise",
                  Deliverable: "WAV",
                  "Acceptance criteria": "No clipping",
                },
              },
            ],
          },
        ],
      },
    });
  });
  await page.goto("/academy/workspace");
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  for (const name of Object.keys(questions.Accept))
    await page
      .getByLabel(name, { exact: true })
      .fill(name === "Available hours" ? "6" : "1");
  await page.getByRole("button", { name: "Save accept" }).click();
  await expect(page.getByText("My assignment · Accepted")).toBeVisible();
  await page.getByText("Methods for this project").click();
  await expect(page.getByRole("searchbox")).toHaveValue("Reduce vocal noise");
  await page
    .getByRole("navigation", { name: "Academy workspace" })
    .getByText("Lab")
    .click();
  await expect(page.getByText(/No active run allowance/)).toBeVisible();
  deny = true;
  await page.getByText("Refresh projects").click();
  await expect(page.getByText("Reduce vocal noise")).toHaveCount(0);
  await expect(page.getByText("Sign in through Account")).toBeVisible();
});

test("Real mobile handoff from team lead to participant and back", async ({
  page,
}) => {
  const mf = new Miniflare({
    modules: true,
    compatibilityDate: "2026-06-01",
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
  });
  try {
    const db = await mf.getD1Database("DB");
    await db.batch(
      readFileSync("cloudflare/inquiries.sql", "utf8")
        .split(";")
        .filter((s) => s.trim())
        .map((s) => db.prepare(s)),
    );
    await db
      .prepare("INSERT INTO studio_members VALUES ('owner',1),('artist',1)")
      .run();
    await db.prepare("INSERT INTO studio_owners VALUES ('owner',1)").run();
    const tokens = {
      owner: randomBytes(32).toString("hex"),
      artist: randomBytes(32).toString("hex"),
    };
    for (const [user, token] of Object.entries(tokens))
      await db
        .prepare("INSERT INTO member_sessions VALUES (?,?,unixepoch()+600)")
        .bind(createHash("sha256").update(token).digest("hex"), user)
        .run();
    let current = tokens.owner;
    const origin = "https://www.intervised.com";
    await page.route("**/api/session", async (route) => {
      const res = await mf.dispatchFetch(origin + "/api/session", {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/json",
          cookie: "__Host-review=" + current,
        },
        body: route.request().postData(),
      });
      await route.fulfill({
        status: res.status,
        contentType: "application/json",
        body: await res.text(),
      });
    });
    await page.setViewportSize({ width: 390, height: 850 });

    await db
      .prepare(
        "INSERT INTO assignment_grants VALUES ('owner','artist','Artist A')",
      )
      .run();
    const open = async () => page.goto("/academy/workspace?view=Projects");
    const click = async (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    const submit = async (
      step: string,
      fields: Record<string, string> = {},
    ) => {
      if (step !== "Propose") await click(step);
      const form = page.locator("form").filter({
        has: page.getByRole("heading", { name: step, exact: true }),
      });
      for (const [name, opts] of Object.entries(questions[step])) {
        const input = opts.length
          ? form.getByRole("combobox", { name, exact: true })
          : form.getByLabel(name, { exact: true });
        if (opts.length) await input.selectOption(fields[name] || opts[0]);
        else
          await input.fill(
            fields[name] ||
              (name.endsWith(" minutes") ? "Unknown" : "Reference A"),
          );
      }
      await click("Save " + step.toLowerCase());
      await expect(form).toHaveCount(0);
    };
    await open();
    await page.getByText("Propose a project", { exact: true }).click();
    await page
      .getByRole("combobox", { name: "Participant" })
      .selectOption("Artist A");
    await submit("Propose", { Objective: "Cut film to a beat" });
    current = tokens.artist;
    await open();
    await submit("Accept", {
      "Available hours": "4",
      "Already committed hours": "1",
      "Hours needed": "2",
    });
    await submit(
      "Check",
      Object.fromEntries(
        Object.keys(questions.Check)
          .filter((k) => !k.endsWith(" evidence"))
          .map((k) => [k, "Satisfied"]),
      ),
    );
    await submit("Start");
    await submit("Deliver");
    current = tokens.owner;
    await open();
    await submit("Verify", {
      "Capability and context": "Film timing",
      Observation: "Tool assisted",
    });
    await submit("Close");
    current = tokens.artist;
    await open();
    await submit("Credit");
    await expect(page.getByText(/Credit consent on file/)).toBeVisible();
    await submit("Withdraw");
    await expect(page.getByText(/Private record/)).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  } finally {
    await mf.dispose();
  }
});
