// Photographs the 3D toy library with the installed Chrome (no browser download):
//   node scripts/render-library.mjs sheets     contact sheets for review   → docs/library/*.png
//   node scripts/render-library.mjs posters    one picture per toy/variant → apps/web/public/library/*.webp
//   node scripts/render-library.mjs one <id> [variant]   a single large picture → docs/library/<id>.png
// The posters are the store's image fallback when a device does not show 3D.
import { build } from "esbuild";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const root = fileURLToPath(new URL("..", import.meta.url));
const mode = process.argv[2] ?? "sheets";

const out = await build({
  entryPoints: [join(root, "scripts/library/viewer.ts")],
  bundle: true,
  format: "esm",
  write: false,
  minify: true,
  target: "es2022",
  logLevel: "error",
});
const js = out.outputFiles[0].text;
const html = `<!doctype html><meta charset="utf-8"><body><script type="module" src="/viewer.js"></script>`;
const server = createServer((req, res) => {
  if (req.url?.startsWith("/viewer.js")) {
    res.writeHead(200, { "content-type": "text/javascript" });
    res.end(js);
  } else {
    res.writeHead(200, { "content-type": "text/html" });
    res.end(html);
  }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}/`;

// The toy list comes from the library itself (bundled for Node through esbuild as well).
const lib = await build({ stdin: { contents: "export { toyCatalogue } from './packages/toys3d/src/index.ts'", resolveDir: root, loader: "ts" }, bundle: true, platform: "node", format: "esm", write: false, logLevel: "error" });
const { toyCatalogue } = await import(`data:text/javascript;base64,${Buffer.from(lib.outputFiles[0].text).toString("base64")}`);
const toys = toyCatalogue();

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.error("page error:", e.message));

async function shoot(query, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto(base + "?" + query);
  await page.waitForFunction(() => window.__done || window.__error, null, { timeout: 120_000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
  return page.locator("canvas").screenshot({ omitBackground: query.includes("bg=transparent") });
}

if (mode === "sheets") {
  mkdirSync(join(root, "docs/library"), { recursive: true });
  const per = 16;
  for (let i = 0; i < toys.length; i += per) {
    const ids = toys.slice(i, i + per).map((t) => t.id);
    const size = 300;
    const rows = Math.ceil(ids.length / 4);
    const png = await shoot(`ids=${ids.join(",")}&cols=4&size=${size}&labels=1&detail=${process.argv[3] ?? 2}`, 4 * size, rows * (size + 22));
    const file = join(root, `docs/library/sheet-${i / per + 1}.png`);
    writeFileSync(file, png);
    console.log("wrote", file);
  }
} else if (mode === "one") {
  mkdirSync(join(root, "docs/library"), { recursive: true });
  const id = process.argv[3];
  const variant = process.argv[4];
  const png = await shoot(`ids=${id}&cols=1&size=720${variant ? `&variant=${variant}` : ""}&yaw=${process.argv[5] ?? 0.55}&time=${process.argv[6] ?? 0}`, 720, 720);
  writeFileSync(join(root, `docs/library/${id}${variant ? `-${variant}` : ""}.png`), png);
  console.log("wrote", id);
} else if (mode === "posters") {
  const dir = join(root, "apps/web/public/library");
  mkdirSync(dir, { recursive: true });
  const index = {};
  for (const toy of toys) {
    for (const v of toy.variants) {
      const png = await shoot(`ids=${toy.id}&cols=1&size=640&variant=${v.key}&bg=transparent`, 640, 640);
      const name = `${toy.id}--${v.key}.webp`;
      await sharp(png).resize(640, 640).webp({ quality: 82, alphaQuality: 90 }).toFile(join(dir, name));
      (index[toy.id] ??= {})[v.key] = `/library/${name}`;
    }
    console.log("posters", toy.id);
  }
  writeFileSync(join(dir, "index.json"), JSON.stringify(index, null, 1));
}

await browser.close();
server.close();
void readFileSync;
