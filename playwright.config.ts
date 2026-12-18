import { defineConfig } from "@playwright/test";

const port = Number(process.env.PORTFOLIO_E2E_PORT ?? 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORTFOLIO_E2E_PORT 必须是 1 至 65535 之间的整数。");
}
const origin = `http://127.0.0.1:${port}`;
const browserName = process.env.PORTFOLIO_E2E_BROWSER ?? "chromium";
if (browserName !== "chromium" && browserName !== "webkit" && browserName !== "firefox") {
  throw new Error("PORTFOLIO_E2E_BROWSER 必须是 chromium、webkit 或 firefox。");
}

const editorialPort = port === 65535 ? port - 1 : port + 1;
const editorialOrigin = "http://127.0.0.1:" + editorialPort;
const profiles = [
  { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  { name: "mobile", use: { viewport: { width: 360, height: 740 }, hasTouch: true } },
];
const editorial = /@editorial\b/;
export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: origin, browserName, trace: "retain-on-failure" },
  projects: [
    ...profiles.map((p) => ({ ...p, grepInvert: editorial })),
    ...profiles.map((p) => ({
      name: "editorial-" + p.name,
      grep: editorial,
      use: { ...p.use, baseURL: editorialOrigin },
    })),
  ],
  webServer: [
    {
      command: `pnpm exec astro preview --host 127.0.0.1 --port ${port}`,
      url: origin,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `node scripts/preview-editorial.mjs ${editorialPort} --fixtures`,
      url: editorialOrigin,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
