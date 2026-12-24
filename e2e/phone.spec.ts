import { expect, test } from "@playwright/test";
import { addToCart } from "./helpers";

test.describe("on a phone", () => {
  test("nothing is wider than the screen", async ({ page }) => {
    for (const path of ["/ar", "/he/c/vehicles", "/en/p/teddy-bear", "/ar/cart", "/en/gift-finder"]) {
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(1);
    }
  });

  test("the menu opens and closes", async ({ page }) => {
    await page.goto("/en");
    await page.getByRole("button", { name: "Menu" }).click();
    const nav = page.getByRole("dialog").getByRole("navigation", { name: "Shop" });
    await expect(nav).toBeVisible();
    await page.getByRole("button", { name: "Close menu" }).click();
    await expect(nav).toBeHidden();
  });

  test("the cart drawer shows what was added", async ({ page }) => {
    await addToCart(page, "teddy-bear");
    // Adding a toy opens the cart drawer by itself; otherwise the cart button does.
    const drawer = page.getByRole("dialog", { name: "Your cart" });
    if (!(await drawer.isVisible())) await page.getByRole("button", { name: /^Cart, 1/ }).click();
    await expect(drawer.getByText(/Teddy/i).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("tap targets on the toy page are big enough", async ({ page }) => {
    await page.goto("/en/p/teddy-bear");
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main button, main a.btn, main input[type=radio] + *")]
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ el: el.outerHTML.slice(0, 80), ...el.getBoundingClientRect().toJSON() }))
        .filter((r) => r.width < 24 || r.height < 24),
    );
    expect(small).toEqual([]);
  });
});
