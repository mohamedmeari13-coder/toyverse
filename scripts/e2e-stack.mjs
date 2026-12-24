// The throwaway shop the browser tests (npm run test:e2e) run against, apart from the dev store:
//   database   in-memory PostgreSQL (PGlite) on 5540 (vitest uses 5530), migrated and seeded fresh on every run
//   API        http://localhost:4095 (uploads go to .data/e2e-uploads)
//   storefront http://localhost:3095, a production build in apps/web/.next-e2e
// Playwright starts this itself (playwright.config.ts) and stops it when the tests finish.
// The owner's password comes from E2E_OWNER_PASSWORD, which the Playwright config makes up.
// Started by hand (npm run serve:test), for speed measurements on a production build of the demo
// shop, it makes one up and writes the sign-in to .data/test-shop-login.txt (git-ignored).
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, rmSync, statSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startLocalDatabase } from "./local-db.mjs";
import { portInUse, root, runApps } from "./run.mjs";

const DB_PORT = 5540;
const API_PORT = 4095;
const WEB_PORT = 3095;
const DIST = ".next-e2e";

if (!process.env.E2E_OWNER_PASSWORD) {
  process.env.E2E_OWNER_PASSWORD = `${randomBytes(12).toString("base64url")}7`;
  mkdirSync(join(root, ".data"), { recursive: true });
  writeFileSync(join(root, ".data/test-shop-login.txt"), `Test shop (npm run serve:test), gone when it stops\naddress: http://localhost:3095/admin\nemail: owner@toyverse.test\npassword: ${process.env.E2E_OWNER_PASSWORD}\n`, { mode: 0o600 });
  console.log("[e2e] admin sign-in for this run: .data/test-shop-login.txt");
}
for (const port of [DB_PORT, API_PORT, WEB_PORT]) {
  if (await portInUse(port)) {
    console.error(`[e2e] port ${port} is already in use. Stop whatever is running there, then try again.`);
    process.exit(1);
  }
}

const env = {
  ...process.env,
  // "test", not "production": production insists on https addresses, which a local run does not have.
  NODE_ENV: "test",
  DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${DB_PORT}/postgres?sslmode=disable`,
  PUBLIC_WEB_URL: `http://localhost:${WEB_PORT}`,
  API_PUBLIC_URL: `http://localhost:${API_PORT}`,
  API_INTERNAL_URL: `http://127.0.0.1:${API_PORT}`,
  // A fixed throwaway secret: this database lives in memory and disappears with the run.
  APP_SECRET: "e2e-only-secret-not-for-real-stores-0123456789abcdef",
  COOKIE_SECURE: "false",
  ALLOW_SANDBOX_PAYMENTS: "true",
  PAYMENT_PROVIDERS: "sandbox",
  LOCAL_STORAGE_DIR: join(root, ".data/e2e-uploads"),
  LOG_LEVEL: "warn",
  SEED_OWNER_EMAIL: "owner@toyverse.test",
  SEED_OWNER_PASSWORD: process.env.E2E_OWNER_PASSWORD,
  NEXT_DIST_DIR: DIST,
  NEXT_TELEMETRY_DISABLED: "1",
};

const run = (cmd, args, folder) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: join(root, folder), env, stdio: "inherit", shell: process.platform === "win32" });
    child.on("exit", (code) => resolve(code));
  });

/** The newest change time of the storefront's source, to know when the test build is stale. */
function newest(dir) {
  let t = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    t = Math.max(t, e.isDirectory() ? newest(p) : statSync(p).mtimeMs);
  }
  return t;
}

// 1. Build the storefront for the test API, unless an up-to-date test build is already there.
const webDir = join(root, "apps/web");
const buildId = join(webDir, DIST, "BUILD_ID");
const sources = Math.max(newest(join(webDir, "src")), newest(join(root, "packages/shared/src")), newest(join(root, "packages/toys3d/src")), statSync(join(webDir, "next.config.ts")).mtimeMs);
if (process.env.E2E_REBUILD === "1" || !existsSync(buildId) || statSync(buildId).mtimeMs < sources) {
  console.log("[e2e] building the storefront for the tests (a few minutes)…");
  rmSync(join(webDir, DIST), { recursive: true, force: true });
  const build = (cmd, args) =>
    new Promise((resolve) => {
      const child = spawn(cmd, args, { cwd: webDir, env: { ...env, NODE_ENV: "production" }, stdio: "inherit", shell: process.platform === "win32" });
      child.on("exit", (code) => resolve(code));
    });
  if ((await build("npx", ["next", "build"])) !== 0) {
    console.error("[e2e] the storefront build failed.");
    process.exit(1);
  }
}

// 2. A fresh database with the demo shop in it.
rmSync(join(root, ".data/e2e-uploads"), { recursive: true, force: true });
const db = await startLocalDatabase({ dir: "memory", mainPort: DB_PORT, shadow: false, quiet: true });
for (const args of [["run", "db:migrate:deploy"], ["run", "db:seed"]]) {
  if ((await run("npm", args, "apps/api")) !== 0) {
    console.error(`[e2e] "npm ${args.join(" ")}" failed.`);
    await db.stop();
    process.exit(1);
  }
}

/** Resolves when the API's health check answers (up to two minutes). */
async function apiReady() {
  for (let i = 0; i < 240; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${API_PORT}/api/health`);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("the test API did not start");
}

// 3. The API and the built storefront.
runApps(
  [
    { name: "api", folder: "api", command: "npx", args: ["tsx", "src/server.ts"], env: { ...env, PORT: String(API_PORT) } },
    // The storefront starts once the API answers, so its first pages never miss the API.
    { name: "web", folder: "web", command: "npx", args: ["next", "start", "-p", String(WEB_PORT)], env: { ...env, NODE_ENV: "production", PORT: String(WEB_PORT) }, startAfter: () => apiReady() },
  ],
  { onStop: () => db.stop() },
);
console.log(`[e2e] test shop on http://localhost:${WEB_PORT}`);
