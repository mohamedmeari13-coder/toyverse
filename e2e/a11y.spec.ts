import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addToCart, adminLogin } from "./helpers";

/** WCAG 2.2 A and AA checks by axe-core; any violation fails with its rule, element and help link. */
async function scan(page: Page, name: string) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const found = result.violations.map((v) => ({ rule: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(" ")) }));
  expect(found, `${name}: ${JSON.stringify(found, null, 2)}`).toEqual([]);
}

const STORE_PAGES = [
  "/en",
  "/ar",
  "/he",
  "/en/products",
  "/ar/c/vehicles",
  "/en/p/teddy-bear",
  "/he/p/dino-rex",
  "/en/search?q=train",
  "/en/gift-finder",
  "/ar/playground",
  "/en/saved",
  "/en/track",
  "/en/account",
  "/ar/info/delivery",
];

for (const path of STORE_PAGES) {
  test(`storefront ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await scan(page, path);
  });
}

test("cart and checkout with a toy in the cart", async ({ page }) => {
  await addToCart(page, "teddy-bear");
  for (const path of ["/en/cart", "/ar/checkout"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await scan(page, path);
  }
});

test("admin sign-in page", async ({ page }) => {
  await page.goto("/admin/login");
  await scan(page, "/admin/login");
});

test("admin screens", async ({ page }) => {
  await adminLogin(page);
  for (const path of ["/admin", "/admin/orders", "/admin/products", "/admin/inventory", "/admin/customers", "/admin/reports", "/admin/settings", "/admin/homepage"]) {
    await page.goto(path);
    await expect(page.locator("main h1").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await scan(page, path);
  }
});
