import { allScenes } from "./labs.ts";
import { series } from "./learningModel.ts";
import { isPublicSampleLink } from "./sample-link.ts";

export const types = [
  "Text",
  "Definition",
  "Image",
  "Diagram",
  "Video",
  "Audio",
  "Comparison",
  "Simulation",
  "Question",
  "Exercise",
  "Assignment",
  "Reference",
  "Under the Hood",
] as const;
export type Block = {
  kind: (typeof types)[number];
  heading: string;
  text: string;
  source: string;
};
export type Lesson = { title: string; goal: string; blocks: Block[] };
export const audiences = [
  "Public",
  "Profile",
  "Enrolled",
  "Assigned",
  "Instructor",
] as const;
export type Audience = (typeof audiences)[number];
export type Edition = {
  id: string;
  revision: number;
  state: "Published" | "Draft" | "Withdrawn";
  audience: Audience;
  targets: string[];
  lesson: Lesson;
  created: number;
};
export type Listing = Pick<Edition, "id" | "revision" | "audience"> & {
  title: string;
  goal: string;
};
export const codePattern = /^[0-9a-f]{32}$/;
export const sourceLabels: Partial<Record<Block["kind"], string>> = {
  Image: "Image path",
  Video: "Video path",
  Audio: "Audio path",
  Reference: "HTTPS address",
  Question: "Answer or explanation",
  Comparison: "After",
  Definition: "Example",
  Exercise: "Self-check",
  Assignment: "Submission criteria",
  Diagram: "Steps separated by |",
  Simulation: "Experiment",
  "Under the Hood": "Profile episode",
};
const media =
  /^\/(?:[a-zA-Z0-9_-]+\/)*[\w-]+(?:\.[\w-]+)*\.(?:webp|png|jpe?g|mp4|webm|wav|mp3|m4a|ogg)$/i;
const string = (s: unknown, n: number): s is string =>
  typeof s === "string" && s.length <= n && !s.includes("\0");
export function validLesson(value: unknown, publish: boolean): value is Lesson {
  if (!value || typeof value !== "object") return false;
  const l = value as Lesson;
  if (
    Object.keys(l).length !== 3 ||
    !string(l.title, 100) ||
    !l.title.trim() ||
    !string(l.goal, 300) ||
    (publish && !l.goal.trim()) ||
    !Array.isArray(l.blocks) ||
    !l.blocks.length ||
    l.blocks.length > 16
  )
    return false;
  return l.blocks.every((b) => {
    if (
      !b ||
      Object.keys(b).length !== 4 ||
      !types.includes(b.kind) ||
      !string(b.heading, 100) ||
      !string(b.text, 1600) ||
      !string(b.source, 600)
    )
      return false;
    if (!publish) return true;
    if (
      !b.heading.trim() ||
      !b.text.trim() ||
      (sourceLabels[b.kind] && !b.source.trim())
    )
      return false;
    switch (b.kind) {
      case "Image":
        return media.test(b.source) && /\.(png|webp|jpe?g)$/i.test(b.source);
      case "Audio":
        return media.test(b.source) && /\.(wav|mp3|m4a|ogg)$/i.test(b.source);
      case "Video":
        return media.test(b.source) && /\.(mp4|webm)$/i.test(b.source);
      case "Diagram": {
        const steps = b.source.split("|");
        return (
          steps.length >= 2 &&
          steps.length <= 6 &&
          steps.every((s) => s.trim() && s.length <= 64)
        );
      }
      case "Reference":
        return isPublicSampleLink(b.source);
      case "Simulation":
        return allScenes.some((s) => s.key === b.source);
      case "Under the Hood":
        return series.some((s) => s.id === b.source);
      default:
        return true;
    }
  });
}
