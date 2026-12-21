// Opt-in real release check. Only generated media is used, in an ephemeral browser.
import { URL } from "node:url";
import console from "node:console";
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import { env } from "node:process";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "rhythmcut-"));
const file = (name) => join(dir, name);
const run = (...args) => execFileSync("ffmpeg", ["-v", "error", ...args]);
let server, browser;
try {
  run("-f", "lavfi", "-i", "sine=frequency=440:duration=6", file("song.wav"));
  run(
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=320x240:rate=24:duration=6",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    file("take.mp4"),
  );
  server = await preview({
    preview: { host: "127.0.0.1", port: 4188, strictPort: true },
  });
  browser = await chromium.launch({ executablePath: env.CHROMIUM });
  const page = await browser.newPage({
    viewport: { width: 390, height: 830 },
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(60000);
  const cache = new Map();
  await page.route("**/*", async (route) => {
    const r = route.request(),
      url = new URL(r.url());
    if (url.origin === "http://127.0.0.1:4188") return route.continue();
    if (
      url.origin !== "https://princejona.me" ||
      r.method() !== "GET" ||
      url.pathname.includes("/api/") ||
      !(
        url.pathname.startsWith("/rhythmcut/") ||
        url.pathname === "/assets/app-return.js"
      )
    )
      return route.abort();
    if (!env.RC_ASSET_REPLAY) return route.continue();
    // Restricted test hosts can replay public response bodies. This mode does not test remote headers.
    try {
      if (!cache.has(url.href))
        cache.set(
          url.href,
          promisify(execFile)("curl", ["--max-time", "40", "-fsS", url.href], {
            encoding: "buffer",
            maxBuffer: 32 * 1024 * 1024,
          }),
        );
      const { stdout } = await cache.get(url.href);
      const type =
        {
          js: "application/javascript",
          json: "application/json",
          css: "text/css",
          wasm: "application/wasm",
        }[url.pathname.split(".").pop()] || "text/html";
      await route.fulfill({
        body: stdout,
        contentType: type,
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    } catch {
      await route.abort();
    }
  });
  await page.goto("http://127.0.0.1:4188/systems/rhythm-cut/workspace");
  const f = page.frameLocator("iframe");
  const control = (name) => f.getByText(name, { exact: true }).first();
  await control("Choose song").waitFor();
  await f.locator("input[type=file]").first().setInputFiles(file("song.wav"));
  await control("Begin session").click();
  await f
    .locator('input[accept="video/*"]')
    .first()
    .setInputFiles(file("take.mp4"));
  await control("Start editing").click();
  await control("Export").waitFor();
  await control("Saved").waitFor();
  await page.reload();
  await control("Open projects").click();
  await control("song").click();
  await control("Export").waitFor();
  await control("Export").click();
  const download = page.waitForEvent("download", { timeout: 120000 });
  await control("Render Master").click();
  const master = file("master.mp4");
  await (await download).saveAs(master);
  const { streams } = JSON.parse(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-of",
        "json",
        "-show_entries",
        "stream=codec_name,duration,width,height,nb_frames",
        master,
      ],
      { encoding: "utf8" },
    ),
  );
  const video = streams.find((s) => s.codec_name === "h264"),
    audio = streams.find((s) => s.codec_name === "aac");
  assert(
    video &&
      audio &&
      Math.abs(video.duration - 6) < 0.1 &&
      Math.abs(audio.duration - 6) < 0.1,
  );
  assert.equal(Number(video.nb_frames), 180);
  run("-xerror", "-i", master, "-f", "null", "-");
  const tone = run(
    "-i",
    master,
    "-vn",
    "-ar",
    "8000",
    "-ac",
    "1",
    "-f",
    "s16le",
    "-",
  );
  let n = 0;
  for (let i = 8002; i < 72000; i += 2)
    if (tone.readInt16LE(i - 2) < 0 && tone.readInt16LE(i) >= 0) n++;
  assert(Math.abs(n / 4 - 440) < 2);
  console.log({ video, audio, frequency: n / 4 });
} finally {
  await browser?.close();
  await server?.close();
  rmSync(dir, { recursive: true, force: true });
}
