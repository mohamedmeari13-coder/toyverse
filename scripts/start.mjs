// npm start: the built store (after npm run build), without Docker. DATABASE_URL must be set,
// in the environment or in .env.local. Applies pending database migrations, then starts the API
// (4090) and the storefront (3090). Docker deployments use deploy/docker-compose.yml instead.
import { spawn } from "node:child_process";
import { loadLocalEnv, root, runApps } from "./run.mjs";

loadLocalEnv();
if (!process.env.DATABASE_URL) {
  console.error("[run] DATABASE_URL is not set. Put it in .env.local or the environment (see .env.example).");
  process.exit(1);
}
const code = await new Promise((resolve) => {
  const child = spawn("npm", ["run", "db:migrate:deploy"], { cwd: `${root}apps/api`, stdio: "inherit", shell: process.platform === "win32" });
  child.on("exit", resolve);
});
if (code !== 0) {
  console.error("[run] the database migration failed. See the message above.");
  process.exit(1);
}
runApps([
  { name: "api", folder: "api", script: "start", env: { NODE_ENV: "production", PORT: process.env.API_PORT ?? "4090" } },
  { name: "web", folder: "web", script: "start", env: { NODE_ENV: "production", PORT: "3090" } },
]);
console.log("[run] storefront http://localhost:3090  API http://localhost:4090  (Ctrl+C stops both)");
