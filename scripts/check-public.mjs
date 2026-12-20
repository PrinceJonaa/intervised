import { log } from "node:console";
import { readdirSync, readFileSync, existsSync } from "node:fs";
const files = readdirSync("dist", { recursive: true }).filter((p) =>
  p.endsWith(".html"),
);
if (!files.includes("index.html")) throw Error("Build the public site first");
let count = 0;
for (const file of files) {
  const html = readFileSync("dist/" + file, "utf8");
  if ((html.match(/<h1\b/g) || []).length !== 1)
    throw Error("Heading count on " + file);
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    const path = url.split(/[?#]/)[0];
    if (path === "/") continue;
    if (!existsSync("dist" + path) && !existsSync("dist" + path + ".html"))
      throw Error(file + " links to missing " + url);
    count++;
  }
}
log(files.length + " documents, " + count + " local references checked");
