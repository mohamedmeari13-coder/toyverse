import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

/*
 * Browser tests: npm run test:e2e
 * They run against a throwaway shop (scripts/e2e-stack.mjs: fresh in-memory database, its own API on
 * 4095 and a production build of the storefront on 3095), never against the dev store.
 * They use the Google Chrome installed on the computer (channel "chrome"): nothing to download.
 */
const PORT = 3095;
// Made up per run and handed to the test shop's seed and to the tests (workers inherit it).
process.env.E2E_OWNER_PASSWORD ??= `e2e-${randomBytes(9).toString("base64url")}9`;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  // One browser at a time by default: each 3D page takes a lot of memory, and a computer that also
  // runs other dev servers runs out (crashed workers). E2E_WORKERS=3 on a roomier machine.
  workers: Number(process.env.E2E_WORKERS ?? (process.env.CI ? 2 : 1)),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "en-GB",
    timezoneId: "Asia/Jerusalem",
  },
  projects: [
    // Default Chrome: in headless mode WebGL is software-only, so the shop starts in pictures mode.
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" }, testIgnore: [/three-d\.spec/, /no-webgl\.spec/, /phone\.spec/] },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" }, testMatch: /phone\.spec/ },
    // A browser with no WebGL at all: everything must still work with pictures.
    { name: "no-webgl", use: { ...devices["Desktop Chrome"], channel: "chrome", launchOptions: { args: ["--disable-webgl", "--disable-3d-apis"] } }, testMatch: /no-webgl\.spec/ },
    // 3D forced on through the software renderer, to check the scenes draw and move.
    { name: "3d", use: { ...devices["Desktop Chrome"], channel: "chrome", launchOptions: { args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } }, testMatch: /three-d\.spec/ },
  ],
  webServer: {
    command: "node scripts/e2e-stack.mjs",
    url: `http://localhost:${PORT}/api/v1/settings/public`,
    // Building the test storefront can take a few minutes on the first run.
    timeout: 600_000,
    reuseExistingServer: false,
    stdout: "pipe",
    stderr: "pipe",
    env: { E2E_OWNER_PASSWORD: process.env.E2E_OWNER_PASSWORD },
  },
});
