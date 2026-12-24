// npm run dev: the whole store on this computer.
//   storefront  http://localhost:3090   (the merchant admin is at /admin on the same address)
//   API         http://localhost:4090   (its OpenAPI description: /api/v1/openapi.json)
// With no DATABASE_URL set, it starts the local development database (PGlite on port 5520),
// or uses the one already running there.
import { spawn } from "node:child_process";
import { loadLocalEnv, portInUse, root, runApps } from "./run.mjs";
import { startLocalDatabase } from "./local-db.mjs";

loadLocalEnv();

let db = null;
if (!process.env.DATABASE_URL) {
  if (await portInUse(5520)) console.log("[db] using the local database already running on port 5520");
  else db = await startLocalDatabase();
}

for (const [name, port] of [["API", 4090], ["storefront", 3090]]) {
  if (await portInUse(port)) {
    console.error(`[run] port ${port} (${name}) is already in use. Stop whatever is running there, then try again.`);
    await db?.stop();
    process.exit(1);
  }
}

// Bring the database up to date (safe to repeat), and prepare the demo store on its very first run.
// (Not spawnSync: the local database may be served by this very process and must keep answering.)
const npm = (args) =>
  new Promise((resolve) => {
    const child = spawn("npm", args, { cwd: `${root}apps/api`, stdio: "inherit", shell: process.platform === "win32" });
    child.on("exit", (code) => resolve(code));
  });
for (const args of [["run", "db:migrate:deploy"], ["run", "db:seed", "--", "--if-new"]]) {
  if ((await npm(args)) !== 0) {
    console.error(`[run] "npm ${args.join(" ")}" failed. See the message above.`);
    await db?.stop();
    process.exit(1);
  }
}

runApps(
  [
    // Each app gets its own port: a PORT set for the whole store (as preview tools do) must not
    // send the API to the storefront's port.
    { name: "api", folder: "api", script: "dev", env: { PORT: process.env.API_PORT ?? "4090" } },
    { name: "web", folder: "web", script: "dev", env: { PORT: "3090" } },
  ],
  { onStop: () => db?.stop() },
);
console.log("[run] storefront http://localhost:3090  admin http://localhost:3090/admin  API http://localhost:4090  (Ctrl+C stops everything)");
