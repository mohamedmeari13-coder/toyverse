// After npm install: generate the database client (when the schema exists) and copy the 3D
// decoders (Draco, Basis/KTX2) from three.js into the web app's public folder, so the browser
// loads them from the store's own origin.
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync } from "node:fs";

if (existsSync("apps/api/prisma/schema.prisma") && !process.env.SKIP_PRISMA_GENERATE) {
  execSync("npm run db:generate --workspace @toyverse/api", { stdio: "inherit" });
}
const libs = "node_modules/three/examples/jsm/libs";
if (existsSync(libs)) {
  for (const [from, to] of [
    [`${libs}/draco/gltf`, "apps/web/public/three/draco"],
    [`${libs}/basis`, "apps/web/public/three/basis"],
  ]) {
    if (!existsSync(from)) continue;
    mkdirSync(to, { recursive: true });
    cpSync(from, to, { recursive: true });
  }
}
