import { lessons, classKey } from "./learningModel.ts";
import { isPublicSampleLink } from "./sample-link.ts";
import { labs } from "./labs.ts";
export const kinds = [
  "Bookmark",
  "Note",
  "Highlight",
  "Question",
  "Revisit",
  "Setting",
  "Project",
] as const;
export const evidence = [
  "Applied in a project",
  "Independent demonstration",
  "Transfer to another field",
  "Created a new method",
  "Taught someone",
] as const;
export type Entry = {
  lesson: string;
  section: number;
  kind: (typeof kinds)[number];
  title: string;
  body: string;
  collection: string;
  link: string;
  proof: (typeof evidence)[number];
  setting: number;
};
export type Saved = {
  id: string;
  revision: number;
  updated: number;
  share: string | null;
  payload: Entry;
};
export function validEntry(data: unknown): data is Entry {
  if (!data || typeof data !== "object") return false;
  const e = data as Entry;
  const l = lessons.find((x) => x.id === e.lesson);
  const fits = (s: string, n: number) => typeof s === "string" && s.length <= n;
  return (
    typeof e.lesson === "string" &&
    Object.keys(e).length === 9 &&
    Number.isInteger(e.section) &&
    e.section >= 0 &&
    e.section < (l?.sections.length ?? (classKey.test(e.lesson) ? 16 : 0)) &&
    kinds.includes(e.kind) &&
    evidence.includes(e.proof) &&
    fits(e.title, 100) &&
    !!e.title.trim() &&
    fits(e.body, 1500) &&
    fits(e.collection, 60) &&
    fits(e.link, 512) &&
    (!e.link || isPublicSampleLink(e.link)) &&
    [0, 1, 2].includes(e.setting) &&
    (e.kind !== "Setting" || labs.some((l) => l.id === e.lesson)) &&
    (["Bookmark", "Revisit", "Setting"].includes(e.kind) || !!e.body.trim())
  );
}
