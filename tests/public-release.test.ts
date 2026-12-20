import test from "node:test";
import assert from "node:assert/strict";
import { matches, beatPack, productPath } from "../src/beat-pack";
import { validateMedia } from "../scripts/validate-media";
import { canPublish } from "../src/publication";
import hashes from "../scripts/public-media.json" with { type: "json" };
test("only known public scopes and intact media pass", () => {
  validateMedia();
  assert.throws(() => validateMedia({}), /Unreviewed/);
  assert.throws(
    () => validateMedia({ ...hashes, "/photos/red-stoop.webp": "changed" }),
    /Changed/,
  );
  assert.equal(canPublish("constructor", "profile"), false);
  assert.equal(canPublish("reina-hondo", "heartz4sale"), false);
  assert.equal(canPublish("prince-jona", "heartz4sale"), true);
});
test("two packs, same-track facets and distinct deep links", () => {
  const track = {
    ...beatPack.tracks[0],
    producer: "Example",
    genre: "Drill",
    license: "Example",
    mood: "Quiet",
  };
  const second = {
    ...beatPack,
    slug: "test-2",
    name: "Fixture",
    tracks: [track],
  };
  assert.notEqual(productPath(second), productPath(beatPack));
  assert.ok(
    matches(
      second,
      track,
      new URLSearchParams(
        "q=fixture&producer=Example&genre=Drill&license=Example&mood=Quiet",
      ),
    ),
  );
  assert.ok(
    !beatPack.tracks.some((t) =>
      matches(beatPack, t, new URLSearchParams("bpm=138&key=D+minor")),
    ),
  );
});
