import { labs } from "./labs.ts";
import { tracks } from "./tracks.ts";
export const apiScenes = [
  "A new song, an old website",
  "Connect the two",
  "Ask for the latest release",
  "Try releasing a song",
  "Where else does this work?",
  "Plan your connection",
];
export const series = [
  {
    id: "square",
    title: "How Intervised takes payments",
    summary: "Follow a cover order from a price tag to a confirmed payment.",
    sections: [
      "Choose artwork",
      "Check the amount",
      "Create an order",
      "Open Square",
      "Verify the update",
      "Notify the studio",
    ],
  },
  {
    id: "booking",
    title: "How online booking works",
    summary:
      "Find an opening, hold it and see what happens when two people want it.",
    sections: [
      "Choose a window",
      "Check the calendar",
      "Hold the slot",
      "Confirm or release",
      "Update the schedule",
    ],
  },
  {
    id: "memory",
    title: "How a website remembers you",
    summary:
      "Explore a profile, a session and a saved lesson across two devices.",
    sections: [
      "A guest visits",
      "Verify identity",
      "Open a session",
      "Store progress",
      "Return on another device",
      "End the session",
    ],
  },
];
export const lessons = [
  { id: "api", title: "How apps communicate", sections: apiScenes },
  ...tracks.map(([id, title]) => ({
    id,
    title,
    sections: ["Step one", "Step two", "Step three"],
  })),
  ...series,
  ...labs,
];
export const classKey = /^class-([0-9a-f-]{36})-([1-9][0-9]{0,8})$/;
export function lessonPath(id: string, step?: number) {
  const match = classKey.exec(id);
  const link = match
    ? "/academy?view=classes&class=" + match[1] + "&edition=" + match[2]
    : labs.some((l) => l.id === id)
      ? "/academy?view=labs&lab=" + id
      : id === "api"
        ? "/academy?lesson=api"
        : series.some((e) => e.id === id)
          ? "/academy?episode=" + id
          : "/academy?track=" + encodeURIComponent(id);
  return step === undefined ? link : link + "&section=" + step;
}
export type RecordState = {
  seen: number;
  read: number;
  tried: number;
  at: number;
  updated: number;
};
export type Library = Record<string, RecordState>;
export const blank: RecordState = {
  seen: 0,
  read: 0,
  tried: 0,
  at: 0,
  updated: 0,
};
export function count(mask: number) {
  return mask.toString(2).split("1").length - 1;
}
export function validLibrary(input: unknown): input is Library {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  return Object.entries(input).every(([id, v]) => {
    const n = classKey.test(id)
      ? 16
      : id === "releases"
        ? 30
        : lessons.find((l) => l.id === id)?.sections.length;
    return (
      !!n &&
      v &&
      typeof v === "object" &&
      Object.keys(v).length === 5 &&
      [v.read, v.seen, v.tried].every(
        (m) => Number.isInteger(m) && m >= 0 && m < 2 ** n,
      ) &&
      Number.isInteger(v.at) &&
      v.at >= 0 &&
      v.at < n &&
      Number.isSafeInteger(v.updated) &&
      v.updated >= 0 &&
      v.updated <= 8640000000000000
    );
  });
}
// Merge only bits edited on this device. An unchanged field never undoes another device's progress.
export function mergeEdits(remote: Library, base: Library, local: Library) {
  const result = { ...remote };
  for (const [id, v] of Object.entries(local)) {
    const old = base[id] || blank,
      other = remote[id] || blank;
    const bits = (k: "read" | "seen" | "tried") =>
      (other[k] | (v[k] & ~old[k])) & ~(old[k] & ~v[k]);
    if (
      v.updated !== old.updated ||
      v.read !== old.read ||
      v.seen !== old.seen ||
      v.tried !== old.tried
    )
      result[id] = {
        seen: bits("seen"),
        read: bits("read"),
        tried: bits("tried"),
        updated: Math.max(other.updated, v.updated),
        at: other.updated > v.updated ? other.at : v.at,
      };
  }
  return result;
}
