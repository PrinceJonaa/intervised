import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const baseURL = "http://127.0.0.1:3432";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  reporter: "list",
  timeout: 45000,
  use: {
    baseURL,
    launchOptions: {
      executablePath:
        process.env.CHROMIUM ||
        (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    },
    actionTimeout: 6000,
  },
  webServer: {
    url: baseURL,
    command: "node scripts/test-server.mjs",
    reuseExistingServer: false,
  },
});
