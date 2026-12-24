import { describe, expect, it } from "vitest";
import {
  allocate,
  BUILT_IN_CATEGORIES,
  canMoveOrder,
  computeTotals,
  contrast,
  formatGiftCode,
  hasPermission,
  normalizeGiftCode,
  PERMISSIONS,
  recommendGifts,
  resolveTheme,
  SCENES,
  scoreGift,
  SETTING_KEYS,
  settingDefaults,
  SYSTEM_ROLES,
  THEME_KEYS,
  THEMES,
  type GiftCandidate,
  type GiftRules,
  type PricedLine,
} from "./index";

const lines: PricedLine[] = [
  { key: "a", productId: "p1", categoryId: "c1", unitMinor: 9990, quantity: 2 },
  { key: "b", productId: "p2", categoryId: "c2", unitMinor: 4990, quantity: 1 },
];

describe("checkout totals", () => {
  it("adds lines and VAT included in the price", () => {
    const t = computeTotals({ lines, vatPercent: 18 });
    expect(t.subtotalMinor).toBe(24970);
    expect(t.totalMinor).toBe(24970);
    expect(t.itemCount).toBe(3);
    expect(t.vatMinor).toBe(Math.round(24970 - 24970 / 1.18));
  });

  it("applies a percent coupon, spread over lines exactly", () => {
    const t = computeTotals({ lines, vatPercent: 18, coupon: { code: "TEN", kind: "PERCENT", value: 10 } });
    expect(t.discountMinor).toBe(2497);
    expect(Object.values(t.lineDiscounts).reduce((a, b) => a + b, 0)).toBe(2497);
    expect(t.totalMinor).toBe(24970 - 2497);
  });

  it("limits a coupon to its category and caps it", () => {
    const t = computeTotals({ lines, vatPercent: 18, coupon: { code: "C2", kind: "PERCENT", value: 50, categoryIds: ["c2"], maxDiscountMinor: 2000 } });
    expect(t.discountMinor).toBe(2000);
    expect(t.lineDiscounts).toEqual({ b: 2000 });
  });

  it("refuses a coupon under its minimum or for other products", () => {
    expect(computeTotals({ lines, vatPercent: 18, coupon: { code: "BIG", kind: "FIXED", value: 1000, minSubtotalMinor: 50000 } }).coupon).toEqual({ code: "BIG", applied: false, reason: "min_subtotal" });
    expect(computeTotals({ lines, vatPercent: 18, coupon: { code: "X", kind: "FIXED", value: 1000, productIds: ["nope"] } }).coupon?.reason).toBe("not_applicable");
  });

  it("never discounts below zero", () => {
    const t = computeTotals({ lines, vatPercent: 18, coupon: { code: "ALL", kind: "FIXED", value: 999999 } });
    expect(t.discountMinor).toBe(24970);
    expect(t.totalMinor).toBe(0);
  });

  it("charges delivery unless over the free threshold or a free-delivery coupon", () => {
    expect(computeTotals({ lines, vatPercent: 18, delivery: { feeMinor: 3000, freeOverMinor: 30000 } }).deliveryMinor).toBe(3000);
    expect(computeTotals({ lines, vatPercent: 18, delivery: { feeMinor: 3000, freeOverMinor: 20000 } }).deliveryMinor).toBe(0);
    const t = computeTotals({ lines, vatPercent: 18, delivery: { feeMinor: 3000, freeOverMinor: null }, coupon: { code: "SHIP", kind: "FREE_DELIVERY", value: 0 } });
    expect(t.deliveryMinor).toBe(0);
    expect(t.freeDelivery).toBe(true);
  });

  it("takes a gift card after fees and leaves the rest to pay", () => {
    const t = computeTotals({ lines, vatPercent: 18, delivery: { feeMinor: 3000, freeOverMinor: null }, codFeeMinor: 1000, giftWrapMinor: 500, giftCardBalanceMinor: 10000 });
    expect(t.giftCardMinor).toBe(10000);
    expect(t.totalMinor).toBe(24970 + 3000 + 1000 + 500 - 10000);
    const all = computeTotals({ lines, vatPercent: 18, giftCardBalanceMinor: 10 ** 7 });
    expect(all.giftCardMinor).toBe(24970);
    expect(all.totalMinor).toBe(0);
    expect(all.vatMinor).toBe(0);
  });

  it("allocates remainders so parts add up", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(0, [1, 2])).toEqual([0, 0]);
    expect(allocate(7, [0, 0])).toEqual([0, 0]);
  });

  it("formats gift codes in groups and reads them back", () => {
    expect(formatGiftCode("abcd2345efgh6789")).toBe("ABCD-2345-EFGH-6789");
    expect(normalizeGiftCode(" abcd-2345 efgh-6789 ")).toBe("ABCD2345EFGH6789");
  });
});

const rules: GiftRules = {
  weights: { age: 3, budget: 2, interests: 3, skills: 2, setting: 1, occasion: 1, category: 2, rating: 0.5 },
  boostProducts: {},
  boostCategories: {},
  excludeProducts: [],
  hideOutOfStock: true,
  maxResults: 10,
};

const toy = (id: string, o: Partial<GiftCandidate> = {}): GiftCandidate => ({
  id,
  priceMinor: 10000,
  ageMinMonths: 36,
  ageMaxMonths: null,
  interests: [],
  skills: [],
  setting: "indoor",
  occasions: [],
  categoryId: null,
  inStock: true,
  rating: null,
  safety: [],
  ...o,
});

describe("gift finder", () => {
  it("never suggests small parts under three, nor toys for older children", () => {
    expect(scoreGift({ age: "1-3" }, toy("beads", { ageMinMonths: 12, safety: ["small-parts"] }), rules)).toEqual({ id: "beads", excluded: "small-parts" });
    expect(scoreGift({ age: "1-3" }, toy("chem", { ageMinMonths: 96 }), rules)).toEqual({ id: "chem", excluded: "too-young" });
    expect(scoreGift({ age: "6-8" }, toy("chem", { ageMinMonths: 96 }), rules)).toEqual({ id: "chem", excluded: "too-young" });
    expect("score" in scoreGift({ age: "9-12" }, toy("chem", { ageMinMonths: 96 }), rules)).toBe(true);
  });

  it("hides out-of-stock and excluded toys, and toys far over budget", () => {
    expect(scoreGift({}, toy("x", { inStock: false }), rules)).toEqual({ id: "x", excluded: "out-of-stock" });
    expect(scoreGift({}, toy("x"), { ...rules, excludeProducts: ["x"] })).toEqual({ id: "x", excluded: "excluded" });
    expect(scoreGift({ budgetMaxMinor: 5000 }, toy("x", { priceMinor: 9000 }), rules)).toEqual({ id: "x", excluded: "over-budget" });
  });

  it("ranks by interests and explains why", () => {
    const list = recommendGifts(
      { age: "3-5", interests: ["vehicles", "space"], budgetMaxMinor: 20000 },
      [toy("doll", { interests: ["dolls"] }), toy("car", { interests: ["vehicles"] }), toy("rocket", { interests: ["vehicles", "space"] })],
      rules,
    );
    expect(list.map((g) => g.id)).toEqual(["rocket", "car", "doll"]);
    expect(list[0]!.reasons).toContainEqual({ kind: "interest", key: "space" });
    expect(list[0]!.reasons).toContainEqual({ kind: "age" });
  });

  it("lets the shop boost a toy", () => {
    const list = recommendGifts({ interests: ["vehicles"] }, [toy("car", { interests: ["vehicles"] }), toy("bear")], { ...rules, boostProducts: { bear: 10 } });
    expect(list[0]!.id).toBe("bear");
    expect(list[0]!.reasons).toContainEqual({ kind: "shop-pick" });
  });

  it("breaks ties by the cheaper toy and caps the list", () => {
    const list = recommendGifts({}, [toy("b", { priceMinor: 900 }), toy("a", { priceMinor: 500 }), toy("c", { priceMinor: 500 })], { ...rules, maxResults: 2 });
    expect(list.map((g) => g.id)).toEqual(["a", "c"]);
  });
});

describe("orders, roles, settings, themes", () => {
  it("only allows sensible order moves", () => {
    expect(canMoveOrder("CONFIRMED", "OUT_FOR_DELIVERY", "DELIVERY")).toBe(true);
    expect(canMoveOrder("CONFIRMED", "OUT_FOR_DELIVERY", "PICKUP")).toBe(false);
    expect(canMoveOrder("CANCELLED", "CONFIRMED", "DELIVERY")).toBe(false);
    expect(canMoveOrder("COMPLETED", "REFUNDED", "PICKUP")).toBe(true);
  });

  it("gives the owner everything and the viewer only views", () => {
    expect(SYSTEM_ROLES.owner.permissions).toEqual(PERMISSIONS);
    expect(SYSTEM_ROLES.manager.permissions).not.toContain("staff.manage");
    expect(SYSTEM_ROLES.viewer.permissions.every((p) => p.endsWith(".view"))).toBe(true);
    expect(hasPermission(SYSTEM_ROLES.clerk.permissions, ["orders.manage", "inventory.adjust"])).toBe(true);
    expect(hasPermission(SYSTEM_ROLES.clerk.permissions, "orders.refund")).toBe(false);
  });

  it("has valid defaults for every setting", () => {
    for (const key of SETTING_KEYS) expect(() => settingDefaults(key)).not.toThrow();
    const exp = settingDefaults("experiences");
    expect(exp.hero3d).toBe(true);
    expect(settingDefaults("tax").vatPercent).toBe(18);
  });

  it("links every category to a scene", () => {
    expect(BUILT_IN_CATEGORIES).toHaveLength(8);
    for (const c of BUILT_IN_CATEGORIES) expect(SCENES).toContain(c.scene);
  });

  it("keeps text readable on every theme", () => {
    expect(THEME_KEYS).toHaveLength(8);
    for (const key of THEME_KEYS) {
      const t = THEMES[key];
      expect(contrast(t.colors.ink, t.colors.bg), `${key} body text`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.colors.primaryInk, t.colors.primary), `${key} button text`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.colors.accentInk, t.colors.accent), `${key} accent button text`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.colors.primary, t.colors.bg), `${key} links`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.colors.muted, t.colors.bg), `${key} secondary text`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.colors.muted, t.colors.surface), `${key} secondary text on cards`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("fixes unreadable merchant colours by choosing the ink", () => {
    const t = resolveTheme("candy", { primary: "#ffeb3b" });
    expect(t.colors.primary).toBe("#ffeb3b");
    expect(contrast(t.colors.primaryInk, t.colors.primary)).toBeGreaterThanOrEqual(4.5);
    const dark = resolveTheme("magical", { background: "#101010" });
    expect(contrast(dark.colors.ink, dark.colors.bg)).toBeGreaterThanOrEqual(4.5);
  });
});

import { parseToyQuery } from "./query";

describe("search phrases", () => {
  it("reads ages and budgets in three languages", () => {
    expect(parseToyQuery("robot for a 5 year old under 150")).toMatchObject({ text: "robot", ageMonths: 60, priceMaxMinor: 15000 });
    expect(parseToyQuery("دمية لعمر 3 سنوات أقل من 100 شيكل")).toMatchObject({ text: "دميه", ageMonths: 36, priceMaxMinor: 10000 });
    expect(parseToyQuery("פאזל לגיל 4 עד 80 ₪")).toMatchObject({ text: "פאזל", ageMonths: 48, priceMaxMinor: 8000 });
    expect(parseToyQuery("teddy 18 months")).toMatchObject({ text: "teddy", ageMonths: 18 });
    expect(parseToyQuery("لعبة لعمر سنتين")).toMatchObject({ ageMonths: 24 });
    expect(parseToyQuery("lego castle")).toEqual({ text: "lego castle", ageMonths: undefined, priceMaxMinor: undefined, understood: [] });
  });
});
