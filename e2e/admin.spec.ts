import { expect, test } from "@playwright/test";
import { adminLogin, watchErrors } from "./helpers";

test.describe("merchant admin", () => {
  test("signed-out visitors go to the sign-in page", async ({ page }) => {
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Forders/);
  });

  test("a wrong password is refused", async ({ page }) => {
    await page.context().addCookies([{ name: "tv_admin_locale", value: "en", url: "http://localhost:3095" }]);
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("owner@toyverse.test");
    await page.getByLabel("Password", { exact: true }).fill("not-the-password-1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("dashboard, then an order moved along", async ({ page }) => {
    const errors = watchErrors(page);
    await adminLogin(page);
    await expect(page.getByText("Sales").first()).toBeVisible();
    await page.getByRole("link", { name: "Orders", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
    // The seed leaves some orders confirmed and waiting for the shop.
    await page.getByRole("button", { name: /^Confirmed/ }).click();
    await page.locator("table a[href^='/admin/orders/']").first().click();
    await expect(page.getByRole("heading", { name: /^Order TV-/ })).toBeVisible();
    await page.getByRole("button", { name: "Being prepared" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("switch", { name: "Tell the customer" }).click();
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByText("Order updated")).toBeVisible();
    await expect(page.locator("main header").getByText("Being prepared").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a coupon is created and listed", async ({ page }) => {
    await adminLogin(page);
    await page.goto("/admin/coupons");
    await page.getByRole("button", { name: /New coupon/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Code", { exact: true }).fill("E2ETEST");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("cell", { name: /E2ETEST/ })).toBeVisible();
  });

  test("a toy's details are saved", async ({ page }) => {
    await adminLogin(page);
    await page.goto("/admin/products?q=duck");
    await page.locator("table a[href^='/admin/products/']").first().click();
    const isNew = page.getByRole("switch", { name: "Mark as new" });
    const was = (await isNew.getAttribute("aria-checked")) === "true";
    await isNew.click();
    const save = page.getByRole("button", { name: "Save", exact: true });
    const saved = page.waitForResponse((r) => r.request().method() === "PUT" && /\/admin\/products\//.test(r.url()));
    await save.click();
    expect((await saved).status()).toBe(200);
    await page.reload();
    await expect(page.getByRole("switch", { name: /Mark as new/ })).toHaveAttribute("aria-checked", String(!was));
  });

  test("every admin screen opens without errors", async ({ page }) => {
    const errors = watchErrors(page);
    await adminLogin(page);
    for (const path of ["reports", "customers", "coupons", "gift-cards", "products", "inventory", "categories", "sets", "reviews", "media", "homepage", "appearance", "experiences", "gift-finder", "delivery", "pages", "settings", "data", "team", "audit", "system", "account", "welcome"]) {
      await page.goto(`/admin/${path}`);
      await expect(page.locator("main h1").first()).toBeVisible();
      await expect(page.getByText("This could not be loaded.")).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
});
