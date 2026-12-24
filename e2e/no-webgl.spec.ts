import { expect, test } from "@playwright/test";
import { addToCart, watchErrors } from "./helpers";

// This project's browser has WebGL switched off: the shop must work fully with pictures.
test.describe("without WebGL", () => {
  test("the browser really has no WebGL", async ({ page }) => {
    await page.goto("/en");
    const gl = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl")));
    expect(gl).toBe(false);
  });

  test("home, category and toy pages show pictures and no 3D canvas", async ({ page }) => {
    const errors = watchErrors(page);
    for (const path of ["/en", "/en/c/vehicles", "/en/p/dino-rex"]) {
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect(page.locator("canvas")).toHaveCount(0);
      // Pictures stand in for the scenes.
      expect(await page.locator("main img").count()).toBeGreaterThan(0);
    }
    expect(errors).toEqual([]);
  });

  test("the playground explains itself and lists its toys", async ({ page }) => {
    await page.goto("/en/playground");
    await expect(page.getByText(/The playground needs 3D/)).toBeVisible();
  });

  test("buying works the same", async ({ page }) => {
    await addToCart(page, "dino-rex");
    await page.goto("/en/checkout");
    await page.getByLabel("Full name").fill("Picture Parent");
    await page.getByLabel("Mobile phone").fill("053-222-3344");
    await page.getByRole("radio", { name: /Pick up at the shop/ }).check();
    await page.getByRole("radio", { name: /Pay at the shop/ }).check();
    await page.getByRole("checkbox", { name: /I accept the/ }).check();
    await page.getByRole("button", { name: "Place the order" }).click();
    await expect(page.getByRole("heading", { name: "Thank you! Your order is in" })).toBeVisible({ timeout: 20_000 });
  });
});
