import test from "node:test";
import assert from "node:assert/strict";
import { candidate } from "../scripts/rhythmcut-release.mjs";
import pin from "../src/rhythmcut.json" with { type: "json" };
test("RhythmCut rejects incompatible promotion and restores the preceding approved identity", () => {
  const release = {
    ...pin,
    app: "RhythmCut",
    path: "/rhythmcut/",
    source: "https://github.com/PrinceJonaa/rhythmcut",
    publicationMode: "pinned",
    verifiedChecks: ["timeline editing", "storage", "decoded exports"],
  };
  const html = '<script type="module" src="' + pin.entry + '"></script>';
  const future = { ...release, commit: "a".repeat(40), version: "0.6.1" };
  assert.equal(candidate(future, html, future.commit).version, "0.6.1");
  for (const patch of [
    { commit: "other" },
    { app: "other" },
    { version: "0.7.0" },
    { verifiedChecks: [] },
  ])
    assert.throws(() =>
      candidate({ ...release, ...patch }, html, release.commit),
    );
  assert.throws(() => candidate(release, "", release.commit));
  assert.deepEqual(candidate(release, html, pin.commit), {
    ...pin,
    enabled: true,
  });
});
