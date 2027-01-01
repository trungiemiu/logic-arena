import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  timeout: 90000,
  workers: 1,
  use: {
    channel: process.env.CI ? "chromium" : "msedge",
    baseURL: process.env.GAME_URL || "http://127.0.0.1:5173/",
    trace: "retain-on-failure",
  },
  webServer: process.env.GAME_URL
    ? undefined
    : {
        command: "npm run dev -- --host 127.0.0.1",
        url: "http://127.0.0.1:5173/",
        reuseExistingServer: true,
      },
});
