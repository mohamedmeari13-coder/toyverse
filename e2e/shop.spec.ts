import { expect, test } from "@playwright/test";
import { addToCart, watchErrors } from "./helpers";

test.describe("storefront", () => {
  test("home page in each language, with the right direction", async ({ page }) => {
    const errors = watchErrors(page);
    for (const [locale, dir] of [
      ["en", "ltr"],
      ["ar", "rtl"],
      ["he", "rtl"],
    ] as const) {
      await page.goto(`/${locale}`);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", dir);
      await expect(page.locator("h1").first()).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test("the bare address goes to a language", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/(ar|he|en)(\/|$)/);
  });

  test("category, filters and toy page", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/en/c/vehicles");
    await expect(page.locator("h1")).toContainText(/Cars/i);
    const cards = page.locator("main a[href*='/en/p/']");
    await expect(cards.first()).toBeVisible();
    const before = await cards.count();
    expect(before).toBeGreaterThan(1);
    await cards.first().click();
    await expect(page).toHaveURL(/\/en\/p\//);
    await expect(page.getByRole("button", { name: "Add to cart" }).first()).toBeVisible();
    // Structured data for search engines is on every toy page.
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.some((x) => x.includes('"Product"'))).toBe(true);
    expect(errors).toEqual([]);
  });

  test("search finds toys and says when nothing matches", async ({ page }) => {
    await page.goto("/en/search?q=train");
    await expect(page.locator("main a[href*='/en/p/']").first()).toBeVisible();
    const res = await page.goto("/en/search?q=zzzzqqq");
    expect(res?.status()).toBe(200);
    await expect(page.getByText("No toys match these choices.")).toBeVisible();
    await expect(page.locator("main a[href*='/en/p/']")).toHaveCount(0);
  });

  test("not found page", async ({ page }) => {
    const res = await page.goto("/en/p/no-such-toy");
    expect(res?.status()).toBe(404);
  });
});

test.describe("buying", () => {
  test("guest checkout: pickup, pay at the shop", async ({ page }) => {
    const errors = watchErrors(page);
    await addToCart(page, "teddy-bear");
    await page.goto("/en/checkout");
    await page.getByLabel("Full name").fill("Test Parent");
    await page.getByLabel("Mobile phone").fill("050-123-4567");
    await page.getByRole("radio", { name: /Pick up at the shop/ }).check();
    await page.getByRole("radio", { name: /Pay at the shop/ }).check();
    await page.getByRole("checkbox", { name: /I accept the/ }).check();
    await page.getByRole("button", { name: "Place the order" }).click();
    await expect(page.getByRole("heading", { name: "Thank you! Your order is in" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Order number TV-\d+/)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("coupon in the cart, then card payment on the test payment page", async ({ page }) => {
    await addToCart(page, "teddy-bear", 2);
    await page.goto("/en/cart");
    await page.getByLabel("Discount code").fill("WELCOME10");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("Code WELCOME10 applied")).toBeVisible();
    await page.getByRole("link", { name: "Checkout" }).first().click();
    await page.getByLabel("Full name").fill("Card Parent");
    await page.getByLabel("Mobile phone").fill("052-765-4321");
    await page.getByRole("radio", { name: /Pick up at the shop/ }).check();
    await page.getByRole("radio", { name: /Pay by card now/ }).check();
    await page.getByRole("checkbox", { name: /I accept the/ }).check();
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByRole("heading", { name: "Test payment page" })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Approve the payment" }).click();
    await expect(page.getByRole("heading", { name: "Thank you! Your order is in" })).toBeVisible({ timeout: 20_000 });
  });

  test("an order can be followed with its number and phone", async ({ page }) => {
    await addToCart(page, "rubber-duck");
    await page.goto("/en/checkout");
    await page.getByLabel("Full name").fill("Track Parent");
    await page.getByLabel("Mobile phone").fill("054-111-2233");
    await page.getByRole("radio", { name: /Pick up at the shop/ }).check();
    await page.getByRole("radio", { name: /Pay at the shop/ }).check();
    await page.getByRole("checkbox", { name: /I accept the/ }).check();
    await page.getByRole("button", { name: "Place the order" }).click();
    const number = (await page.getByText(/Order number TV-\d+/).textContent())!.match(/TV-\d+/)![0];
    await page.context().clearCookies();
    await page.goto("/en/track");
    await page.getByLabel("Order number").fill(number);
    await page.getByLabel("Mobile phone").fill("054-111-2233");
    await page.getByRole("button", { name: "Find the order" }).click();
    await expect(page.getByText(number).first()).toBeVisible();
  });
});
