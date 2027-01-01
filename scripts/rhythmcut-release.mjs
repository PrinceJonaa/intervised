// Local promotion only. No hosting credentials or deployment actions.
import console from "node:console";
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { env, argv, execPath } from "node:process";
const root = "https://princejona.me/rhythmcut/";
const pin = "src/rhythmcut.json";
export function candidate(m, html, expected) {
  assert.match(expected, /^[0-9a-f]{40}$/);
  assert.equal(m.commit, expected);
  assert.equal(m.app, "RhythmCut");
  assert.equal(m.source, "https://github.com/PrinceJonaa/rhythmcut");
  assert.equal(m.publicationMode, "pinned");
  assert.equal(m.path, "/rhythmcut/");
  assert.match(m.version, /^0\.[67]\.\d+$/);
  const entry = html.match(
    /<script[^>]*type="module"[^>]*src="(\/rhythmcut\/assets\/index-[\w-]+\.js)"/,
  )?.[1];
  assert.ok(entry, "Missing studio entry");
  for (const check of [/storage/i, /decoded exports/i, /timeline editing/i])
    assert(m.verifiedChecks.some((x) => check.test(x)));
  return { version: m.version, commit: m.commit, entry, enabled: true };
}
function write(next) {
  const temp = pin + ".new";
  writeFileSync(temp, JSON.stringify(next, null, 2) + "\n");
  renameSync(temp, pin);
}
if (resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = argv[2] || "check",
    old = JSON.parse(readFileSync(pin, "utf8"));
  if (mode === "disable") write({ ...old, enabled: false });
  else {
    assert(["check", "promote", "rollback"].includes(mode));
    const read = (path) =>
      execFileSync("curl", ["--max-time", "30", "-fsS", root + path], {
        encoding: "utf8",
      });
    const m = JSON.parse(read("release.json"));
    const next = candidate(
      m,
      read(""),
      mode === "check" ? old.commit : argv[3],
    );
    if (mode === "check") assert.deepEqual(next, old);
    else {
      assert(!existsSync("src/rhythmcut.json.new"));
      write(next);
      try {
        const run = (args) =>
          execFileSync(execPath, args, { stdio: "inherit", env });
        run(["cloudflare/build.mjs"]);
        run(["node_modules/vite/bin/vite.js", "build"]);
        run(["--import", "tsx", "scripts/prerender.tsx"]);
        run(["--import", "tsx", "scripts/beat-zip.mjs"]);
        run(["scripts/check-public.mjs"]);
        run([
          "node_modules/@playwright/test/cli.js",
          "test",
          "tests/systems.spec.ts",
          "tests/outputs.spec.ts",
        ]);
        assert.deepEqual(
          candidate(JSON.parse(read("release.json")), read(""), next.commit),
          next,
        );
      } catch (e) {
        write(old);
        throw e;
      }
    }
    console.log("Verified local release", next.version, next.commit);
  }
}
