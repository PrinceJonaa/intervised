import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync, copyFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { displayCopy, hasPictogram } from "../src/editorialText.ts";

test("Editorial rules reject pictographs, flags, keycaps and text icons while retaining multilingual names", () => {
  for (const c of [
    "\u{1f4f7}",
    "\u2197",
    "\u{1f1fa}\u{1f1f8}",
    "1\ufe0f\u20e3",
    "\u2582",
    "\u2764",
  ])
    assert(hasPictogram(c));
  assert.equal(
    displayCopy("Meet \u{1F469}\u200D\u{1F4BB} the studio"),
    "Meet the studio",
  );
  assert(!hasPictogram("Reina · 音楽 / 3:20 – 4:00 #1 / R&B"));
});
test("Offline migration, revision rollback and independent recovery of synthetic studio records", () => {
  const sql = readFileSync("cloudflare/inquiries.sql", "utf8");
  const before = sql.split("CREATE TABLE IF NOT EXISTS academy_events")[0];
  assert(before.length < sql.length);
  const root = mkdtempSync(join(tmpdir(), "intervised-restore-"));
  const live = join(root, "practice.sqlite"),
    backup = join(root, "before.sqlite");
  const open = (file: string) =>
    new DatabaseSync(file, { enableForeignKeyConstraints: true });
  let db = open(live);
  try {
    db.exec(before);
    db.prepare(
      "INSERT INTO inquiries(id,digest,receipt,service,revision,name,email,details) VALUES (?,?,?,?,?,?,?,?)",
    ).run(
      "a".repeat(32),
      "b".repeat(64),
      "TEST-1234567890",
      "contact",
      1,
      "Fixture",
      "restore@example.invalid",
      "Restore exercise",
    );
    db.exec("INSERT INTO studio_members VALUES('participant',1),('lead',1)");
    const snapshot = () =>
      JSON.stringify(db.prepare("SELECT * FROM inquiries ORDER BY id").all());
    const expected = snapshot();
    db.close();
    copyFileSync(live, backup);
    db = open(live);
    db.exec(sql);
    db.exec(sql);
    assert.equal(snapshot(), expected);
    db.exec("BEGIN");
    db.exec("UPDATE inquiries SET status='closed'");
    assert.notEqual(snapshot(), expected);
    db.exec("ROLLBACK");
    assert.equal(snapshot(), expected);
    db.exec(
      "INSERT INTO academy_events(project,version,manager,member,actor,phase,step,payload,expires,remaining,consent) VALUES('project',1,'lead','participant','lead','Proposed','Propose','{}',0,0,0)",
    );
    db.close();
    const stable = join(root, "after.sqlite");
    copyFileSync(live, stable);
    rmSync(live);
    for (const [source, current] of [
      [backup, false],
      [stable, true],
    ] as const) {
      copyFileSync(source, live);
      db = open(live);
      assert.equal(snapshot(), expected);
      assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
      assert.equal(
        db.prepare("PRAGMA integrity_check").get()?.integrity_check,
        "ok",
      );
      assert.equal(
        !!db
          .prepare("SELECT name FROM sqlite_master WHERE name='academy_latest'")
          .get(),
        current,
      );
      if (current)
        assert.equal(
          db.prepare("SELECT phase FROM academy_latest").get()?.phase,
          "Proposed",
        );
      db.exec("UPDATE inquiries SET status='reviewing'");
      assert.equal(
        db.prepare("SELECT status FROM inquiries").get()?.status,
        "reviewing",
      );
      db.close();
    }
  } finally {
    if (db.isOpen) db.close();
    rmSync(root, { recursive: true, force: true });
  }
});
