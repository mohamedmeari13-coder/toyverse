// npm run measure [-- --url http://localhost:3090] [--runs 3] [--gpu] [--scenes-only]
// Measures Core Web Vitals on the main pages in Chrome, as a phone (throttled 4G, 4× slower CPU)
// and as a desktop, and writes web-vitals.json. Targets: LCP < 2500 ms, CLS < 0.1, INP < 200 ms.
//   LCP  largest contentful paint, from the browser's own PerformanceObserver
//   CLS  layout shift, summed over the visit (session windows, like Chrome's report)
//   INP  the slowest of a few real interactions (open the menu, pick a colour, add to cart, filter)
// It also counts the 3D frames per second on the home page and in the playground with the
// visitor's quality left on automatic (pass --gpu to let Chrome use the graphics card).
// Measure the built shop (npm run build, npm start), not the dev server: dev pages are much slower.
import { writeFileSync } from "node:fs";
import { chromium, devices } from "@playwright/test";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const BASE = arg("url", "http://localhost:3090").replace(/\/$/, "");
const RUNS = Number(arg("runs", "3"));
const GPU = process.argv.includes("--gpu");
const SCENES_ONLY = process.argv.includes("--scenes-only");
const TARGET = { lcp: 2500, cls: 0.1, inp: 200 };

const PAGES = [
  { name: "home", path: "/he" },
  { name: "category", path: "/he/c/vehicles" },
  { name: "toy", path: "/he/p/dino-rex", interact: "colour" },
  { name: "search", path: "/en/search?q=car" },
  { name: "listing", path: "/ar/products", interact: "filter" },
  { name: "gift finder", path: "/en/gift-finder" },
  { name: "cart", path: "/en/cart" },
];

// Throttling like Lighthouse's phone preset.
const PHONE_NET = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 };

const OBSERVE = () => {
  const v = { lcp: 0, cls: 0, inp: 0 };
  window.__vitals = v;
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) v.lcp = Math.max(v.lcp, e.startTime);
  }).observe({ type: "largest-contentful-paint", buffered: true });
  let win = 0,
    first = 0,
    last = 0;
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      if (e.hadRecentInput) continue;
      if (win && e.startTime - last < 1000 && e.startTime - first < 5000) win += e.value;
      else {
        win = e.value;
        first = e.startTime;
      }
      last = e.startTime;
      v.cls = Math.max(v.cls, win);
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (e.interactionId) v.inp = Math.max(v.inp, e.duration);
  }).observe({ type: "event", buffered: true, durationThreshold: 16 });
};

async function interact(page, kind) {
  const tap = async (loc) => {
    if ((await loc.count()) === 0) return;
    await loc.first().click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(300);
  };
  if (kind === "colour") await tap(page.locator("main label:has(input[name=variant])").nth(1));
  if (kind === "filter") await tap(page.locator("main input[type=checkbox]"));
  // On every page: open and close the cart (a common first tap).
  await tap(page.locator("header button").last());
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
}

async function measurePage(browser, profile, p) {
  const context = await browser.newContext(profile === "phone" ? { ...devices["Pixel 7"] } : { viewport: { width: 1440, height: 900 } });
  await context.addInitScript(OBSERVE);
  const page = await context.newPage();
  if (profile === "phone") {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.emulateNetworkConditions", PHONE_NET);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const t0 = Date.now();
  const res = await page.goto(BASE + p.path, { waitUntil: "load", timeout: 90_000 });
  const loadMs = Date.now() - t0;
  await page.waitForTimeout(2500);
  // Scroll once, as a reader would; late shifts count towards CLS.
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(800);
  await interact(page, p.interact);
  const v = await page.evaluate(() => window.__vitals);
  const bytes = await page.evaluate(() => performance.getEntriesByType("resource").reduce((s, e) => s + (e.transferSize || 0), 0) + (performance.getEntriesByType("navigation")[0]?.transferSize || 0));
  await context.close();
  return { status: res?.status() ?? 0, loadMs, lcp: Math.round(v.lcp), cls: Number(v.cls.toFixed(3)), inp: Math.round(v.inp), kb: Math.round(bytes / 1024) };
}

async function frames(browser, path, setup) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(6000);
  if (setup) await setup(page);
  const out = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const gl = document.querySelector("canvas") ? "3d" : "pictures";
        let n = 0;
        const start = performance.now();
        const tick = (t) => {
          n++;
          if (t - start < 4000) requestAnimationFrame(tick);
          else resolve({ mode: gl, fps: Math.round((n * 10000) / (t - start)) / 10 });
        };
        requestAnimationFrame(tick);
      }),
  );
  const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "webgl2") : "none";
  });
  await context.close();
  return { ...out, renderer };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

const browser = await chromium.launch({ channel: "chrome", headless: true, args: GPU ? ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=default"] : [] });
const results = [];
for (const profile of SCENES_ONLY ? [] : ["phone", "desktop"]) {
  for (const p of PAGES) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(await measurePage(browser, profile, p));
    const row = { profile, page: p.name, path: p.path, lcp: median(runs.map((r) => r.lcp)), cls: Math.max(...runs.map((r) => r.cls)), inp: median(runs.map((r) => r.inp)), kb: median(runs.map((r) => r.kb)), status: runs[0].status };
    row.ok = row.lcp < TARGET.lcp && row.cls < TARGET.cls && row.inp < TARGET.inp;
    results.push(row);
    console.log(`${profile.padEnd(7)} ${p.name.padEnd(12)} LCP ${String(row.lcp).padStart(5)} ms  CLS ${row.cls.toFixed(3)}  INP ${String(row.inp).padStart(4)} ms  ${String(row.kb).padStart(5)} KB  ${row.ok ? "ok" : "OVER TARGET"}`);
  }
}
const scenes = {
  home: await frames(browser, "/en"),
  playground: await frames(browser, "/en/playground", async (page) => {
    const ball = page.getByRole("button", { name: "Throw a ball" });
    if (await ball.count()) for (let i = 0; i < 3; i++) await ball.click().catch(() => {});
  }),
};
console.log(`3D home: ${scenes.home.mode}, ${scenes.home.fps} frames/s · playground: ${scenes.playground.mode}, ${scenes.playground.fps} frames/s · renderer: ${scenes.home.renderer}`);
await browser.close();

const report = { measuredAt: new Date().toISOString(), base: BASE, runsPerPage: RUNS, gpu: GPU, targets: TARGET, results, scenes };
writeFileSync(SCENES_ONLY ? "web-vitals-3d.json" : "web-vitals.json", JSON.stringify(report, null, 2));
const over = results.filter((r) => !r.ok);
console.log(over.length ? `${over.length} of ${results.length} measurements over target (see web-vitals.json)` : `all ${results.length} measurements within target`);
process.exit(over.length ? 1 : 0);
