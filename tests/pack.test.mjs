import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildBeatZip } from "../scripts/beat-zip.mjs";
test("pack ZIPs contain only listed files", () => {
  const dir = mkdtempSync(join(tmpdir(), "release-"));
  try {
    for (const slug of ["first", "second"])
      writeFileSync(join(dir, slug + ".mp3"), slug);
    for (const slug of ["first", "second"]) {
      buildBeatZip(dir, {
        name: slug,
        zip: "/beats/" + slug + ".zip",
        tracks: [{ slug }],
      });
      const bytes = readFileSync(join(dir, slug + ".zip"));
      assert.ok(bytes.includes(slug + ".mp3"));
      assert.ok(!bytes.includes(slug === "first" ? "second.mp3" : "first.mp3"));
    }
  } finally {
    rmSync(dir, { recursive: true });
  }
});
