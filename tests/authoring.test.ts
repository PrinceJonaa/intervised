import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare } from "miniflare";
import { types, validLesson } from "../src/authoring.ts";
import { validLibrary, blank, lessonPath } from "../src/learningModel.ts";

test("Every instructor block has a publishable example. Invalid links, diagrams and experiments stay private", () => {
  const samples: Record<(typeof types)[number], string> = {
    Text: "",
    Definition: "A bus route",
    Image: "/photos/curated-s-genesis-flowers-small.webp",
    Video: "/reel.mp4",
    Audio: "/sample.wav",
    Diagram: "Ask | Check | Reply",
    Comparison: "One record",
    Simulation: "database",
    Question: "Use the order ID",
    Exercise: "Confirm one copy",
    Assignment: "Explain a retry",
    Reference: "https://www.intervised.com/academy",
    "Under the Hood": "square",
  };
  const lesson = {
    title: "Requests",
    goal: "Identify a repeated request",
    blocks: types.map((kind) => ({
      heading: kind,
      text: "Test the same order twice",
      source: samples[kind],
      kind,
    })),
  };
  assert.ok(validLesson(lesson, true));
  for (const [kind, source] of [
    ["Reference", "javascript:alert(1)"],
    ["Image", "/../secret.png"],
    ["Audio", "//example.org/foo.mp3"],
    ["Diagram", "a||b"],
    ["Simulation", "missing"],
    ["Under the Hood", "secret"],
  ]) {
    const draft = {
      ...lesson,
      blocks: [{ heading: "Check", text: "Try this", kind, source }],
    };
    assert.equal(validLesson(draft, false), true);
    assert.equal(validLesson(draft, true), false);
  }
  const id = "class-00000000-0000-0000-0000-000000000001-12";
  assert.ok(validLibrary({ [id]: { ...blank, read: 1 << 15 } }));
  assert.ok(!validLibrary({ [id]: { ...blank, read: 1 << 16 } }));
  assert.match(lessonPath(id, 2), /edition=12&section=2$/);
});

test("E13 upgrade and repeat preserve studio membership, progress, notebooks and lesson editions", async () => {
  const mf = new Miniflare({
    modules: true,
    script: readFileSync(".local/worker.mjs", "utf8"),
    compatibilityDate: "2026-06-01",
    d1Databases: ["DB"],
  });
  try {
    const db = await mf.getD1Database("DB");
    const sql = (name: string) =>
      readFileSync("cloudflare/" + name + ".sql", "utf8");
    const run = (s: string) =>
      db.batch(
        s
          .split(";")
          .filter((q) => q.trim())
          .map((q) => db.prepare(q)),
      );
    await run(
      sql("inquiries").split("CREATE TABLE IF NOT EXISTS learner_sessions")[0],
    );
    await db.prepare("INSERT INTO studio_members VALUES('teacher',1)").run();
    const upgrade = async () => {
      for (const name of ["e13", "e13f", "e13g"]) await run(sql(name));
    };
    await upgrade();
    await db.prepare("INSERT INTO academy_instructors VALUES('teacher')").run();
    await db
      .prepare("INSERT INTO academy_roster VALUES('teacher','example')")
      .run();
    await db
      .prepare(
        "INSERT INTO academy_editions(id,revision,author,state,audience,targets,lesson) VALUES('sample',1,'teacher','Draft','Profile','[]','{}')",
      )
      .run();
    await db
      .prepare(
        "INSERT INTO learning_progress(principal,library) VALUES('reader','{}')",
      )
      .run();
    await db
      .prepare(
        "INSERT INTO academy_entries(owner,id,payload) VALUES('reader','note','{}')",
      )
      .run();
    await upgrade();
    for (const table of [
      "academy_entries",
      "learning_progress",
      "academy_editions",
      "academy_instructors",
      "academy_roster",
      "studio_members",
    ])
      assert.equal(
        await db.prepare("SELECT count(*) AS n FROM " + table).first("n"),
        1,
      );
    assert.equal(await db.prepare("PRAGMA foreign_key_check").first(), null);
  } finally {
    await mf.dispose();
  }
});
