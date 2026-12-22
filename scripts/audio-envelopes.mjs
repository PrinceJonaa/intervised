// Run from the repository root with Node 22+ and FFmpeg after an audio change.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { packs } from "../src/beat-pack.ts";

const data = {};
for (const pack of packs) {
  for (const track of pack.tracks) {
    const pcm = execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-i",
        "public/beats/" + track.slug + ".mp3",
        "-vn",
        "-ac",
        "1",
        "-ar",
        "8000",
        "-f",
        "s16le",
        "pipe:1",
      ],
      { maxBuffer: 64 * 1024 * 1024 },
    );
    const samples = pcm.length / 2;
    const bins = Array.from({ length: 96 }, (_, i) => {
      const first = Math.floor((i * samples) / 96);
      const last = Math.floor(((i + 1) * samples) / 96);
      let energy = 0;
      for (let j = first; j < last; j++) energy += pcm.readInt16LE(2 * j) ** 2;
      return Math.sqrt(energy / Math.max(last - first, 1));
    });
    const peak = Math.max(...bins, 1);
    data[pack.slug + "/" + track.slug] = {
      seconds: Math.round(samples / 8000),
      levels: bins.map((v) => Math.round((100 * v) / peak)),
    };
  }
}
writeFileSync("src/waveforms.json", JSON.stringify(data) + "\n");
