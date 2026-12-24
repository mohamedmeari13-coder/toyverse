import { computeTotals, normalizeCouponCode, normalizeText, pickText, type CouponRule, type Locale, type LocalizedText, type PricedLine, type Totals } from "@toyverse/shared";
import type { Request } from "express";
import type { Services } from "../../lib/context";
import type { Db, Tx } from "../../lib/db";
import { getSetting } from "../../lib/settings";
import { mediaView } from "../catalog/serialize";
import { toyRef } from "../../lib/toys";

/**
 * The cart belongs to a signed-in customer or to an anonymous visitor (cookie). Every view and
 * every checkout prices it again from the database: what the browser shows is never trusted.
 */
export const MAX_QTY = 20;

const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      variant: { include: { product: { include: { media: { orderBy: { sortOrder: "asc" as const }, take: 1, include: { media: true } }, category: { select: { id: true } } } } } },
      bundle: { include: { image: true, items: { include: { variant: { include: { product: { select: { status: true, name: true, categoryId: true } } } } } } } },
    },
  },
};

export type CartRow = NonNullable<Awaited<ReturnType<typeof findCart>>>;

export async function findCart(db: Db | Tx, owner: { customerId?: string; guestToken?: string }) {
  if (owner.customerId) return db.cart.findUnique({ where: { customerId: owner.customerId }, include: cartInclude });
  if (owner.guestToken) return db.cart.findUnique({ where: { guestToken: owner.guestToken }, include: cartInclude });
  return null;
}

export function ownerOf(req: Request) {
  return req.ctx.customer ? { customerId: req.ctx.customer.customerId } : { guestToken: req.ctx.guestToken };
}

export async function ensureCart(db: Db | Tx, owner: { customerId?: string; guestToken?: string }) {
  if (owner.customerId) return db.cart.upsert({ where: { customerId: owner.customerId }, create: { customerId: owner.customerId }, update: {} });
  return db.cart.upsert({ where: { guestToken: owner.guestToken! }, create: { guestToken: owner.guestToken! }, update: {} });
}

export type CouponCheck = { rule: CouponRule; id: string } | { error: "unknown" | "inactive" | "expired" | "not_started" | "used_up" | "already_used" };

/** A coupon code as the cart may use it right now (per-customer limits checked when "who" is known). */
export async function checkCoupon(db: Db | Tx, codeIn: string, now: Date, who?: string | null): Promise<CouponCheck> {
  const code = normalizeCouponCode(codeIn);
  const c = await db.coupon.findUnique({ where: { code } });
  if (!c) return { error: "unknown" };
  if (!c.isActive) return { error: "inactive" };
  if (c.startsAt && c.startsAt > now) return { error: "not_started" };
  if (c.endsAt && c.endsAt < now) return { error: "expired" };
  if (c.usageLimit != null && c.usedCount >= c.usageLimit) return { error: "used_up" };
  if (who && c.perCustomerLimit != null) {
    const used = await db.couponRedemption.count({ where: { couponId: c.id, who } });
    if (used >= c.perCustomerLimit) return { error: "already_used" };
  }
  return {
    id: c.id,
    rule: { code: c.code, kind: c.kind, value: c.value, minSubtotalMinor: c.minSubtotalMinor, maxDiscountMinor: c.maxDiscountMinor, productIds: c.productIds, categoryIds: c.categoryIds },
  };
}

export interface CartLine {
  key: string;
  kind: "variant" | "bundle";
  variantId: string | null;
  bundleId: string | null;
  productId: string | null;
  slug: string | null;
  sku: string;
  name: string;
  nameText: LocalizedText;
  variantName: string;
  variantText: LocalizedText | null;
  unitMinor: number;
  compareAtMinor: number | null;
  quantity: number;
  /** Units the shop can still sell. */
  available: number;
  totalMinor: number;
  image: ReturnType<typeof mediaView>;
  toy: { id: string; variant: string | null } | null;
  issue: null | "unavailable" | "out_of_stock" | "reduced";
  /** What the stock check needs: every variant this line takes and how many. */
  takes: { variantId: string; quantity: number }[];
  categoryId: string | null;
}

/** Prices a cart against the database: current prices, stock, coupon. */
export async function priceCart(
  svc: Services,
  db: Db | Tx,
  cart: CartRow | null,
  locale: Locale,
  opts: { delivery?: { feeMinor: number; freeOverMinor: number | null } | null; codFeeMinor?: number; giftWrap?: boolean; giftCardBalanceMinor?: number; who?: string | null } = {},
) {
  const lines: CartLine[] = [];
  for (const item of cart?.items ?? []) {
    if (item.variant) {
      const v = item.variant;
      const p = v.product;
      const sellable = v.isActive && p.status === "ACTIVE";
      const qty = Math.min(item.quantity, MAX_QTY);
      lines.push({
        key: item.id,
        kind: "variant",
        variantId: v.id,
        bundleId: null,
        productId: p.id,
        slug: p.slug,
        sku: v.sku,
        name: pickText(p.name as LocalizedText, locale),
        nameText: p.name as LocalizedText,
        variantName: pickText(v.name as LocalizedText, locale),
        variantText: (v.name as LocalizedText) ?? null,
        unitMinor: v.priceMinor,
        compareAtMinor: v.compareAtMinor && v.compareAtMinor > v.priceMinor ? v.compareAtMinor : null,
        quantity: qty,
        available: sellable ? v.stock : 0,
        totalMinor: v.priceMinor * qty,
        image: mediaView(svc, p.media[0]?.media, locale),
        toy: toyRef(p.modelToyId, v.toyVariant),
        issue: !sellable ? "unavailable" : v.stock <= 0 ? "out_of_stock" : v.stock < qty ? "reduced" : null,
        takes: [{ variantId: v.id, quantity: qty }],
        categoryId: p.categoryId,
      });
    } else if (item.bundle) {
      const b = item.bundle;
      const sellable = b.isActive && b.items.length > 0 && b.items.every((i) => i.variant.isActive && i.variant.product.status === "ACTIVE");
      const available = sellable ? Math.min(...b.items.map((i) => Math.floor(i.variant.stock / i.quantity))) : 0;
      const qty = Math.min(item.quantity, MAX_QTY);
      lines.push({
        key: item.id,
        kind: "bundle",
        variantId: null,
        bundleId: b.id,
        productId: null,
        slug: b.slug,
        sku: `BUNDLE-${b.slug}`.toUpperCase().slice(0, 40),
        name: pickText(b.name as LocalizedText, locale),
        nameText: b.name as LocalizedText,
        variantName: b.items.map((i) => `${i.quantity}× ${pickText(i.variant.product.name as LocalizedText, locale)}`).join(" · "),
        variantText: null,
        unitMinor: b.priceMinor,
        compareAtMinor: null,
        quantity: qty,
        available,
        totalMinor: b.priceMinor * qty,
        image: mediaView(svc, b.image, locale),
        toy: null,
        issue: !sellable ? "unavailable" : available <= 0 ? "out_of_stock" : available < qty ? "reduced" : null,
        takes: b.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity * qty })),
        categoryId: null,
      });
    }
  }

  const now = svc.now();
  let coupon: { code: string; applied: boolean; reason?: string } | null = null;
  let rule: CouponRule | null = null;
  let couponId: string | null = null;
  if (cart?.couponCode) {
    const check = await checkCoupon(db, cart.couponCode, now, opts.who);
    if ("error" in check) coupon = { code: cart.couponCode, applied: false, reason: check.error };
    else {
      rule = check.rule;
      couponId = check.id;
    }
  }
  // One after the other: inside a transaction both would share one connection.
  const tax = await getSetting(db, "tax");
  const checkout = await getSetting(db, "checkout");
  const priced: PricedLine[] = lines.filter((l) => !l.issue || l.issue === "reduced").map((l) => ({ key: l.key, productId: l.productId ?? l.bundleId!, categoryId: l.categoryId, unitMinor: l.unitMinor, quantity: Math.min(l.quantity, l.available) }));
  const totals: Totals = computeTotals({
    lines: priced,
    coupon: rule,
    delivery: opts.delivery ?? null,
    codFeeMinor: opts.codFeeMinor ?? 0,
    giftWrapMinor: opts.giftWrap && checkout.giftWrap ? checkout.giftWrapMinor : 0,
    giftCardBalanceMinor: opts.giftCardBalanceMinor ?? 0,
    vatPercent: tax.vatPercent,
  });
  if (rule) coupon = totals.coupon;
  return { lines, totals, coupon, couponId, vatPercent: tax.vatPercent, minOrderMinor: checkout.minOrderMinor };
}

export function cartView(priced: Awaited<ReturnType<typeof priceCart>>) {
  return {
    lines: priced.lines.map(({ nameText: _n, variantText: _v, takes: _t, categoryId: _c, ...l }) => l),
    totals: priced.totals,
    coupon: priced.coupon,
    count: priced.lines.reduce((n, l) => n + l.quantity, 0),
    minOrderMinor: priced.minOrderMinor,
    canCheckout: priced.lines.length > 0 && priced.lines.every((l) => l.issue !== "unavailable" && l.issue !== "out_of_stock") && priced.totals.subtotalMinor >= priced.minOrderMinor,
  };
}

/** Moves a visitor's cart into their account when they sign in (quantities add up, capped). */
export async function mergeGuestCart(db: Db, guestToken: string | undefined, customerId: string) {
  if (!guestToken) return;
  const guest = await db.cart.findUnique({ where: { guestToken }, include: { items: true } });
  if (!guest || guest.items.length === 0) return;
  await db.$transaction(async (tx) => {
    const target = await tx.cart.upsert({ where: { customerId }, create: { customerId, couponCode: guest.couponCode }, update: guest.couponCode ? { couponCode: guest.couponCode } : {} });
    for (const i of guest.items) {
      const existing = await tx.cartItem.findFirst({ where: { cartId: target.id, variantId: i.variantId, bundleId: i.bundleId } });
      if (existing) await tx.cartItem.update({ where: { id: existing.id }, data: { quantity: Math.min(MAX_QTY, existing.quantity + i.quantity) } });
      else await tx.cartItem.create({ data: { cartId: target.id, variantId: i.variantId, bundleId: i.bundleId, quantity: i.quantity } });
    }
    await tx.cart.delete({ where: { id: guest.id } });
  });
}

/** The delivery zone for a city name in any language, or null when the shop does not deliver there. */
export async function zoneForCity(db: Db | Tx, city: string) {
  const want = normalizeText(city);
  if (!want) return null;
  const zones = await db.deliveryZone.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
  return zones.find((z) => z.cities.some((c) => normalizeText(c) === want)) ?? zones.find((z) => z.cities.includes("*")) ?? null;
}
