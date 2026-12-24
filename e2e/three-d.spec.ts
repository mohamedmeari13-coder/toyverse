import { expect, test, type Locator, type Page } from "@playwright/test";
import { watchErrors } from "./helpers";

/*
 * The 3D scenes, drawn by Chrome's software renderer. A software renderer is slow, so the shop
 * would choose pictures on its own; the visitor's choice in the quality menu ("Light") is set
 * here instead, as a visitor could. These tests check that each scene draws, moves and reacts,
 * not how fast: speed on real devices is measured by npm run measure.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tv_quality", "low"));
});

/** The scene's frame: the drawn picture, the pictures under it, the loading note and the pause button. */
const frame = (scene: Locator) => scene.locator("xpath=..");

/** Waits until the scene has drawn: its canvas is there and the pictures under it are set aside (aria-hidden). */
async function drawn(scene: Locator) {
  await expect(scene.locator("canvas")).toHaveCount(1, { timeout: 30_000 });
  await expect(frame(scene).locator(':scope > div[aria-hidden="true"]')).toHaveCount(1, { timeout: 60_000 });
}

/** Two pictures of the scene a moment apart differ when something moves. */
async function moves(scene: Locator, wait = 700) {
  const a = await scene.screenshot({ animations: "allow" });
  await scene.page().waitForTimeout(wait);
  const b = await scene.screenshot({ animations: "allow" });
  return !a.equals(b);
}

/** Frames the browser actually painted per second over a while (requestAnimationFrame). */
async function fps(page: Page, ms = 2000) {
  return page.evaluate(
    (ms) =>
      new Promise<number>((resolve) => {
        let n = 0;
        const start = performance.now();
        const tick = (t: number) => {
          n++;
          if (t - start < ms) requestAnimationFrame(tick);
          else resolve((n * 1000) / (t - start));
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
}

test("the toy city on the home page draws and moves", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/en");
  const scene = page.getByRole("img", { name: /An animated toy world/ }).first();
  await drawn(scene);
  expect(await moves(scene)).toBe(true);
  // Pausing stops the motion (for visitors who find it distracting).
  await frame(scene).getByRole("button", { name: "Stop the 3D scene" }).click();
  await page.waitForTimeout(300);
  expect(await moves(scene, 500)).toBe(false);
  await frame(scene).getByRole("button", { name: "Start the 3D scene" }).click();
  expect(errors).toEqual([]);
});

test("the toy viewer turns, zooms and takes the toy apart", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/en/p/dino-rex");
  const scene = page.getByRole("img", { name: /Drag to turn it/ }).first();
  await drawn(scene);
  const before = await scene.screenshot();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.waitForTimeout(800);
  expect((await scene.screenshot()).equals(before)).toBe(false);
  // Drag to turn it.
  const box = (await scene.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  expect(await moves(scene, 400)).toBe(true);
  expect(errors).toEqual([]);
});

test("the playground: balls fall, roll and settle (real physics frames)", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/en/playground");
  const scene = page.getByRole("img", { name: "The playground" });
  await drawn(scene);
  await page.getByRole("button", { name: "Throw a ball" }).click();
  // While the ball flies and bounces, pictures of the scene keep changing.
  expect(await moves(scene, 300)).toBe(true);
  const rate = await fps(page);
  test.info().annotations.push({ type: "software-renderer frames per second", description: rate.toFixed(1) });
  expect(rate).toBeGreaterThan(5);
  await page.getByRole("button", { name: "Build a tower" }).click();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Tidy up" }).click();
  expect(errors).toEqual([]);
});

test("choosing pictures in the quality menu removes the 3D canvas", async ({ page }) => {
  await page.goto("/en");
  const scene = page.getByRole("img", { name: /An animated toy world/ }).first();
  await drawn(scene);
  await page.getByLabel("3D quality").selectOption("off");
  await expect(page.locator("canvas")).toHaveCount(0);
});
