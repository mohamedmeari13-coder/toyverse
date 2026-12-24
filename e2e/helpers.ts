import { expect, type Page } from "@playwright/test";

export const OWNER = { email: "owner@toyverse.test", password: process.env.E2E_OWNER_PASSWORD ?? "" };

/** Page errors and console errors, to assert a page ran cleanly. Known browser noise is left out. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    // Chrome's own notes about WebGL being off or software-only are expected in these runs.
    if (/WebGL|GPU stall|swiftshader|Automatic fallback/i.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

/** Opens a toy's page and adds the chosen colour to the cart. */
export async function addToCart(page: Page, slug: string, quantity = 1) {
  await page.goto(`/en/p/${slug}`);
  const add = page.getByRole("button", { name: "Add to cart" }).first();
  await expect(add).toBeEnabled();
  const more = page.getByRole("group", { name: "Quantity" }).getByRole("button").last();
  for (let i = 1; i < quantity; i++) await more.click();
  await add.click();
  await expect(page.getByText("Added to your cart").first()).toBeVisible();
}

/** Signs in to the admin as the seeded owner, in English. */
export async function adminLogin(page: Page) {
  await page.context().addCookies([{ name: "tv_admin_locale", value: "en", url: "http://localhost:3095" }]);
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password", { exact: true }).fill(OWNER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: /Hello, / })).toBeVisible({ timeout: 20_000 });
}
