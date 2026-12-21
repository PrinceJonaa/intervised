import { readdirSync, readFileSync } from "node:fs";
import { hasPictogram } from "../src/editorialText.ts";
const rejected: string[] = [];
for (const root of ["src", "public", "dist"]) {
  for (const name of readdirSync(root, { recursive: true, encoding: "utf8" })) {
    if (
      !(
        root === "dist"
          ? /\.html$/
          : /\.(?:tsx?|jsx?|css|json|html|md|svg|vtt)$/
      ).test(name)
    )
      continue;
    const path = root + "/" + name;
    const content = readFileSync(path, "utf8").replace(
      /&#(x[0-9a-f]+|\d+);/gi,
      (_, n: string) =>
        String.fromCodePoint(
          n.startsWith("x") ? parseInt(n.slice(1), 16) : Number(n),
        ),
    );
    if (hasPictogram(content)) rejected.push(path);
  }
}
if (rejected.length)
  throw Error("Use descriptive text or SVG icons in " + rejected.join(", "));
