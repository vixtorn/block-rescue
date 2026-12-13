import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./playable-tests",
  reporter: "list",
  workers: 1,
  outputDir: "artifacts/playable-test-results",
  use: { browserName: "chromium", viewport: { width: 390, height: 844 }, screenshot: "off", video: "off", trace: "off" },
});
