import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync, readdirSync } from "node:fs";

// PR #84 selects are for development review only. Keep them out of production output.
const review =
  process.env.VERCEL_ENV === "preview" ||
  (!process.env.VERCEL_ENV && process.env.INTERVISED_REVIEW === "1");
export default defineConfig({
  define: { "import.meta.env.VITE_MENU_PREVIEW": JSON.stringify(review) },
  plugins: [
    react(),
    {
      name: "intervised-menu-review",
      generateBundle() {
        if (!review) return;
        for (const name of readdirSync("src/menu-preview")) {
          if (
            !/^curated-s-(jona-reina-(violin|duo)|manhattan-cover)-small\.webp$/.test(
              name,
            )
          )
            continue;
          this.emitFile({
            type: "asset",
            fileName: "menu-preview/" + name,
            source: readFileSync("src/menu-preview/" + name),
          });
        }
      },
    },
  ],
  build: { assetsInlineLimit: 0 },
});
