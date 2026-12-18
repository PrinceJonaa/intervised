import { build } from "esbuild";
await build({
  entryPoints: ["cloudflare/worker.ts"],
  bundle: true,
  format: "esm",
  target: "es2022",
  outfile: ".local/worker.mjs",
  minify: true,
});
