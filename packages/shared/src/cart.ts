import { includedTax } from "./money";

/**
 * Checkout arithmetic, shared by the API (which is the only one trusted) and the storefront
 * (which shows the same numbers before the order is placed). All amounts are integers in agorot
 * and prices include VAT.
 */
export interface PricedLine {
  key: string;
  productId: string;
  categoryId?: string | null;
  unitMinor: number;
  quantity: number;
}

export type CouponKind = "PERCENT" | "FIXED" | "FREE_DELIVERY";

export interface CouponRule {
  code: string;
  kind: CouponKind;
  /** Percent (1–100) for PERCENT, agorot for FIXED, ignored for FREE_DELIVERY. */
  value: number;
  minSubtotalMinor?: number;
  maxDiscountMinor?: number | null;
  /** Limit the coupon to these products or categories (empty = whole cart). */
  productIds?: string[];
  categoryIds?: string[];
}

export interface DeliveryQuote {
  feeMinor: number;
  /** Free delivery from this subtotal (after discounts); null = never free. */
  freeOverMinor: number | null;
}

export interface TotalsInput {
  lines: PricedLine[];
  coupon?: CouponRule | null;
  /** null for store pickup. */
  delivery?: DeliveryQuote | null;
  codFeeMinor?: number;
  giftWrapMinor?: number;
  /** Balance available on an applied gift card. */
  giftCardBalanceMinor?: number;
  vatPercent: number;
}

export interface Totals {
  itemCount: number;
  subtotalMinor: number;
  discountMinor: number;
  deliveryMinor: number;
  codFeeMinor: number;
  giftWrapMinor: number;
  /** Paid by gift card. */
  giftCardMinor: number;
  /** What is left to pay by the chosen payment method. */
  totalMinor: number;
  /** VAT contained in what the customer pays in money (gift cards were taxed when sold). */
  vatMinor: number;
  freeDelivery: boolean;
  coupon: { code: string; applied: boolean; reason?: "min_subtotal" | "not_applicable" } | null;
  /** The discount spread over the lines it applies to (for invoices and refunds). */
  lineDiscounts: Record<string, number>;
}

export const lineTotal = (l: PricedLine) => l.unitMinor * l.quantity;

function eligible(line: PricedLine, c: CouponRule) {
  const byProduct = c.productIds?.length ? c.productIds.includes(line.productId) : null;
  const byCategory = c.categoryIds?.length ? Boolean(line.categoryId && c.categoryIds.includes(line.categoryId)) : null;
  if (byProduct === null && byCategory === null) return true;
  return Boolean(byProduct) || Boolean(byCategory);
}

/** Splits an amount over weights so the parts add up exactly (largest remainder). */
export function allocate(amount: number, weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0 || amount <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (amount * w) / total);
  const out = raw.map(Math.floor);
  let rest = amount - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (rest <= 0) break;
    out[i]!++;
    rest--;
  }
  return out;
}

export function computeTotals(input: TotalsInput): Totals {
  const lines = input.lines.filter((l) => l.quantity > 0);
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const subtotalMinor = lines.reduce((n, l) => n + lineTotal(l), 0);

  let discountMinor = 0;
  let freeDelivery = false;
  let coupon: Totals["coupon"] = null;
  const lineDiscounts: Record<string, number> = {};

  const c = input.coupon;
  if (c) {
    const targets = lines.filter((l) => eligible(l, c));
    const base = targets.reduce((n, l) => n + lineTotal(l), 0);
    if (subtotalMinor < (c.minSubtotalMinor ?? 0)) coupon = { code: c.code, applied: false, reason: "min_subtotal" };
    else if (targets.length === 0) coupon = { code: c.code, applied: false, reason: "not_applicable" };
    else {
      coupon = { code: c.code, applied: true };
      if (c.kind === "FREE_DELIVERY") freeDelivery = true;
      else {
        let d = c.kind === "PERCENT" ? Math.round((base * Math.min(100, Math.max(0, c.value))) / 100) : Math.max(0, c.value);
        if (c.maxDiscountMinor != null) d = Math.min(d, c.maxDiscountMinor);
        discountMinor = Math.min(d, base);
        const parts = allocate(discountMinor, targets.map(lineTotal));
        targets.forEach((l, i) => (lineDiscounts[l.key] = parts[i]!));
      }
    }
  }

  const afterDiscount = subtotalMinor - discountMinor;
  let deliveryMinor = 0;
  if (input.delivery) {
    const free = freeDelivery || (input.delivery.freeOverMinor != null && afterDiscount >= input.delivery.freeOverMinor);
    freeDelivery = free;
    deliveryMinor = free ? 0 : input.delivery.feeMinor;
  } else freeDelivery = false;

  const codFeeMinor = input.codFeeMinor ?? 0;
  const giftWrapMinor = input.giftWrapMinor ?? 0;
  const gross = afterDiscount + deliveryMinor + codFeeMinor + giftWrapMinor;
  const giftCardMinor = Math.min(Math.max(0, input.giftCardBalanceMinor ?? 0), gross);
  const totalMinor = gross - giftCardMinor;
  return {
    itemCount,
    subtotalMinor,
    discountMinor,
    deliveryMinor,
    codFeeMinor,
    giftWrapMinor,
    giftCardMinor,
    totalMinor,
    vatMinor: includedTax(totalMinor, input.vatPercent),
    freeDelivery,
    coupon,
    lineDiscounts,
  };
}

/** How much more to spend for free delivery, or 0. */
export function freeDeliveryGap(afterDiscountMinor: number, freeOverMinor: number | null): number {
  if (freeOverMinor == null) return 0;
  return Math.max(0, freeOverMinor - afterDiscountMinor);
}

/** Gift card codes: 16 characters in four groups, from an alphabet without look-alikes. */
export const GIFT_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function formatGiftCode(raw: string): string {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.match(/.{1,4}/g)?.join("-") ?? "";
}

export function normalizeGiftCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function normalizeCouponCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}
