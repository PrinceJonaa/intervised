// Keep symbols out of studio-authored copy. Do not rewrite private messages or evidence.
const pictogram =
  /[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}\u20e3\ufe0f\u2190-\u21ff\u2580-\u259f]/u;
export function hasPictogram(value: unknown) {
  return typeof value === "string" && pictogram.test(value);
}
export const editorialHint =
  "Use plain text without emoji or decorative symbols.";

// Older approved records can contain multi-code-point icons. Keep the original
// in storage and remove the complete grapheme only from the public response.
export function displayCopy(value: string) {
  if (!hasPictogram(value)) return value;
  const segments = new Intl.Segmenter(undefined, {
    granularity: "grapheme",
  }).segment(value);
  return Array.from(segments, ({ segment }) =>
    hasPictogram(segment) ? " " : segment,
  )
    .join("")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
