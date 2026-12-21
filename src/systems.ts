import release from "./rhythmcut.json" with { type: "json" };
export const rhythm = {
  id: "rhythm-cut",
  name: "RhythmCut",
  release,
  maturity: "Public studio",
  url: "https://princejona.me/rhythmcut/",
  details: "/systems/rhythm-cut",
  workspace: "/systems/rhythm-cut/workspace",
  operations: [
    "Choose a song",
    "Record or import takes",
    "Edit on the beat",
    "Export video",
  ],
  visibility: "Guest · local",
  permissions:
    "Camera and microphone only for recording. Import existing files without either.",
  device:
    "Use a current browser with local storage and room for the source files and export. Keep this tab active during rendering.",
  output: "video/mp4 or video/webm",
  schema: "intervised.clip.v1",
  support: "/contact?topic=RhythmCut",
  docs: "/systems/rhythm-cut#guide",
} as const;
export async function verifyRelease(signal: AbortSignal) {
  if (!release.enabled) throw Error("Paused");
  const opts = {
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal,
  } as const;
  const [manifest, html] = await Promise.all([
    fetch(rhythm.url + "release.json", opts),
    fetch(rhythm.url, opts),
  ]);
  if (!manifest.ok || !html.ok) throw Error("Unavailable");
  const m = await manifest.json();
  if (
    m.app !== "RhythmCut" ||
    m.path !== "/rhythmcut/" ||
    m.commit !== release.commit ||
    m.version !== release.version ||
    m.publicationMode !== "pinned" ||
    !(await html.text()).includes('src="' + release.entry + '"')
  )
    throw Error("Changed");
}
