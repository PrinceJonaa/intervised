import { readdirSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { prerender } from "react-dom/static";
import { StaticRouter } from "react-router";
import { catalog } from "../src/catalog.ts";
import { divisions } from "../src/model.ts";
import { canonicalFor, labels, titleFor } from "../src/metadata.ts";
import App from "../src/App.tsx";
import articles from "../src/articles.json" with { type: "json" };

import { validateMedia } from "./validate-media.ts";
validateMedia();
const template = readFileSync("dist/index.html", "utf8");
const assets = readdirSync("dist/assets");
const base = "https://www.intervised.com";
const paths = [
  ...Object.keys(labels),
  ...divisions.map((d) => "/services/" + d.toLowerCase()),
  ...catalog.flatMap((s) => ["/services/" + s.slug, "/request/" + s.slug]),
];
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
for (const path of [...paths, "/404"]) {
  // Streaming Suspense can emit inline reveal scripts that the hosting CSP blocks.
  const { prelude, postponed } = await prerender(
    <StaticRouter location={path}>
      <App />
    </StaticRouter>,
    { progressiveChunkSize: Number.MAX_SAFE_INTEGER },
  );
  const markup = await new Response(prelude).text();
  if (postponed || /<script\b|<!--\$[!?]-->/i.test(markup)) {
    throw new Error("Expected fully static application markup on " + path);
  }
  if (
    !markup.includes("<h1") ||
    (path !== "/404" && markup.includes("Page not found."))
  )
    throw new Error("Unable to render " + path);
  const service = catalog.find((s) => path.endsWith("/" + s.slug));
  const article = articles.find((s) => path === "/journal/" + s.slug);
  const title = escape(
    path === "/404" ? "Page not found — Intervised" : titleFor(path),
  );
  const desc = escape(
    service?.summary ||
      article?.meta_description ||
      (path === "/work" &&
        "Selected artist websites, creative systems and photography by Intervised.") ||
      "Music, media, websites and intelligent systems. Work with Intervised remotely or in person in New York City.",
  );
  const file = path === "/" ? "dist/index.html" : "dist" + path + ".html";
  const fonts = assets.filter(
    (name) =>
      name.endsWith(".woff2") &&
      (name.startsWith("inter-") ||
        (path === "/"
          ? name.includes("400-normal")
          : (path === "/about" ||
              path === "/work" ||
              path.startsWith("/field")) &&
            name.includes("400-italic"))),
  );
  const section = path.split("/")[1];
  const moduleName = path.startsWith("/catalog/product/")
    ? "beats"
    : (
        {
          terms: "policy",
          privacy: "policy",
          contact: "request",
          catalog: "publicdestinations",
          photography: "publicdestinations",
          systems: "publicdestinations",
          account: "publicdestinations",
          "work-with-us": "publicdestinations",
        } as Record<string, string>
      )[section] || section;
  const chunk = assets.find(
    (name) =>
      name.toLowerCase().startsWith(moduleName + "-") && name.endsWith(".js"),
  );
  const head = [
    ...fonts.map(
      (name) =>
        '<link rel="preload" as="font" type="font/woff2" href="/assets/' +
        name +
        '" crossorigin>',
    ),
    chunk
      ? '<link rel="modulepreload" href="/assets/' + chunk + '" crossorigin>'
      : "",
    "<title>" + title + "</title>",
    '<link rel="canonical" href="' + base + canonicalFor(path) + '">',
    '<meta name="description" content="' + desc + '">',
    '<meta property="og:title" content="' + title + '">',
    '<meta property="og:description" content="' + desc + '">',
    '<meta property="og:type" content="' +
      (article ? "article" : "website") +
      '">',
    '<meta property="og:url" content="' + base + canonicalFor(path) + '">',
    '<meta property="og:image" content="' +
      base +
      "/photos/" +
      (path.startsWith("/work") ? "band-live" : "red-stoop") +
      '.webp">',
    '<meta name="twitter:card" content="summary_large_image">',
    path.startsWith("/request/") ||
    path === "/404" ||
    path === "/account" ||
    path === "/academy/workspace"
      ? '<meta name="robots" content="noindex">'
      : "",
  ].join("\n");
  const html = template
    .replace("<title>Intervised</title>", () => head)
    .replace(
      '<div id="root"></div>',
      () => '<div id="root" data-path="' + path + '">' + markup + "</div>",
    );
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}
writeFileSync(
  "dist/sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    paths
      .filter(
        (p) =>
          !p.startsWith("/request/") &&
          p !== "/account" &&
          p !== "/academy/workspace",
      )
      .map((p) => "<url><loc>" + base + p + "</loc></url>")
      .join("\n") +
    "\n</urlset>\n",
);
writeFileSync(
  "dist/robots.txt",
  "User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: " +
    base +
    "/sitemap.xml\n",
);
console.log(
  "Rendered " + paths.length + " studio pages, a 404 page and a sitemap.",
);
