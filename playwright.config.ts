import { defineConfig } from "@playwright/test";

const origin = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: origin, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { viewport: { width: 360, height: 740 } } },
  ],
  webServer: {
    command: "pnpm run preview",
    url: origin,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
