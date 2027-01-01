import { preview } from "vite";
import { URL } from "node:url";
import { Buffer } from "node:buffer";
import { readFileSync, existsSync } from "node:fs";
import { Miniflare } from "miniflare";

// This server uses the production Worker bundle with isolated in-memory storage.
const mf = new Miniflare({
  modules: true,
  compatibilityDate: "2026-06-01",
  script: readFileSync(".local/worker.mjs", "utf8"),
  d1Databases: ["DB"],
});
const db = await mf.getD1Database("DB");
await db.batch(
  readFileSync("cloudflare/inquiries.sql", "utf8")
    .split(";")
    .filter((s) => s.trim())
    .map((s) => db.prepare(s)),
);
await db.prepare("INSERT INTO store_hours VALUES(1,'0123456',2,10,22,1,'fixture',unixepoch())").run();
const origin = "https://www.intervised.com";
const config = JSON.parse(readFileSync("vercel.json", "utf8"));
const redirects = config.redirects.filter((r) => !r.has);
const securityHeaders = config.headers.find(
  (rule) => rule.source === "/(.*)",
).headers;
await preview({
  preview: { host: "127.0.0.1", port: 3432, strictPort: true },
  plugins: [
    {
      name: "local-deployment",
      configurePreviewServer(server) {
        server.middlewares.use(async (req, res, next) => {
          for (const { key, value } of securityHeaders)
            res.setHeader(key, value);
          const url = new URL(req.url, "http://127.0.0.1:3432");
          const path = url.pathname;
          for (const rule of config.headers.filter(
            (rule) => rule.source === path,
          ))
            for (const { key, value } of rule.headers)
              res.setHeader(key, value);
          if (path.startsWith("/api/")) {
            const chunks = [];
            for await (const chunk of req) chunks.push(chunk);
            const requestOrigin = req.headers.origin;
            const r = await mf.dispatchFetch(origin + path + url.search, {
              method: req.method,
              headers: {
                "Content-Type": req.headers["content-type"] || "",
                origin:
                  requestOrigin === url.origin ? origin : requestOrigin || "",
              },
              body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
            });
            res.writeHead(r.status, { "Content-Type": "application/json" });
            res.end(await r.text());
            return;
          }
          for (const route of redirects) {
            const match = path.match(
              new RegExp(
                "^" +
                  route.source
                    .replace("/:path*", "(?:/(.*))?")
                    .replace("/:id", "/[^/]+") +
                  "$",
              ),
            );
            if (!match) continue;
            res.writeHead(route.permanent ? 308 : 307, {
              location: route.destination.replace(
                "/:path*",
                match[1] ? "/" + match[1] : "",
              ),
            });
            res.end();
            return;
          }
          if (
            /^\/[a-z0-9/-]+$/.test(path) &&
            existsSync("dist" + path + ".html")
          )
            req.url = path + ".html" + url.search;
          next();
        });
      },
    },
  ],
});
