import { serviceCovers } from "../src/serviceCovers";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { photos, featuredProjects } from "../src/portfolio";
import { films } from "../src/films";
import { serviceProof, projectProof } from "../src/proof";
import { catalog } from "../src/catalog";
import { packs } from "../src/beat-pack";
import { frameCredits, projectCredits, canPublish } from "../src/publication";
import hashes from "./public-media.json" with { type: "json" };

// Locked public derivatives only. A new or edited file needs a reviewed checksum.
export function validateMedia(approved: Record<string, string> = hashes) {
  const seen = new Map<string, string>();
  function check(path: string) {
    if (!Object.hasOwn(approved, path) || path.includes(".."))
      throw Error("Unreviewed placement " + path);
    const digest = createHash("sha256")
      .update(readFileSync("public" + path))
      .digest("hex");
    if (digest !== approved[path]) throw Error("Changed media " + path);
    if (seen.has(digest) && seen.get(digest) !== path)
      throw Error("Duplicate media " + path);
    seen.set(digest, path);
  }
  if (new Set(photos.map((p) => p.id)).size !== photos.length)
    throw Error("Duplicate frame");
  for (const p of photos) {
    if (!p.alt.trim() || !p.title.trim() || !p.width || !p.height)
      throw Error("Missing metadata " + p.id);
    check("/photos/" + p.id + ".webp");
    check("/photos/" + p.id + "-small.webp");
  }
  for (const [items, targets] of [
    [projectProof, featuredProjects],
    [serviceProof, catalog],
  ] as const) {
    for (const [id, proof] of Object.entries(items)) {
      if (
        !targets.some((t) => t.slug === id) ||
        !proof.source.trim() ||
        !proof.description.trim()
      )
        throw Error("Missing source " + id);
      check(proof.poster);
      if (proof.video) check(proof.video);
      if (proof.next) {
        check(proof.next.poster);
        if (proof.next.video) check(proof.next.video);
      }
    }
  }
  for (const path of Object.values(serviceCovers)) check(path);
  for (const film of Object.values(films)) {
    check(film.src);
    check(film.poster);
    check(film.captions);
  }
  for (const pack of packs) check(pack.artwork);
  check("/clips/gallery-session.mp4");
  check("/cinema/console.webp");
  check("/cinema/visuals.mp4");
  check("/cinema/reel.mp4");
  check("/cinema/reel.vtt");
  check("/clips/gallery-session.webp");
  for (const c of frameCredits)
    if (!photos.some((p) => p.id === c.subject))
      throw Error("Unknown photo credit");
  for (const c of projectCredits)
    if (
      canPublish(c.person, c.project) &&
      (!featuredProjects.some((p) => p.slug === c.project) || !c.scope.trim())
    )
      throw Error("Invalid project credit");
}
