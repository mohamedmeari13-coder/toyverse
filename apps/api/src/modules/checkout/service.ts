import { formatMoney, normalizeGiftCode, parsePhone, pickText, type Address, type Locale, type LocalizedText } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { randomToken, sha256 } from "../../lib/crypto";
import type { Db, Tx } from "../../lib/db";
import { badRequest, conflict, HttpError } from "../../lib/errors";
import { nextNumber } from "../../lib/numbering";
import { getSetting } from "../../lib/settings";
import { bumpMetric } from "../analytics/service";
import { findCart, priceCart, zoneForCity, type CartRow } from "../cart/service";
import { publishStock, StockEffects, takeForOrder } from "../inventory/service";
import { notifyCustomer, queueMessage } from "../notifications/outbox";
import { issueInvoice, paymentWords, trackingKey, trackingUrl } from "../orders/service";
import { PROVIDER_LABELS } from "../payments/registry";
import { startPayment } from "../payments/service";

export type Fulfil = "DELIVERY" | "PICKUP";
export type Method = "ONLINE" | "COD" | "WHATSAPP" | "IN_STORE";

export interface CheckoutInput {
  fulfilment: Fulfil;
  address?: Address;
  pickupLocationId?: string;
  paymentMethod: Method;
  provider?: string;
  giftCardCode?: string;
  giftWrap?: boolean;
  giftMessage?: string;
  notes?: string;
  contact: { name: string; phone: string; email?: string };
  marketingOptIn?: boolean;
}

export async function findGiftCard(db: Db | Tx, code: string, now: Date) {
  const norm = normalizeGiftCode(code);
  if (norm.length < 12) return null;
  const card = await db.giftCard.findUnique({ where: { codeHash: sha256(norm) } });
  if (!card || card.status !== "ACTIVE" || (card.expiresAt && card.expiresAt < now)) return null;
  return card;
}

/** What delivery, payment and a gift card would do to this cart (no changes are made). */
export async function quote(svc: Services, db: Db | Tx, cart: CartRow | null, input: Partial<CheckoutInput>, locale: Locale) {
  const checkout = await getSetting(db, "checkout");
  const issues: string[] = [];
  let delivery: { feeMinor: number; freeOverMinor: number | null } | null = null;
  let zone: Awaited<ReturnType<typeof zoneForCity>> = null;
  if (input.fulfilment === "DELIVERY") {
    if (!checkout.delivery) issues.push("delivery_off");
    if (input.address?.city) {
      zone = await zoneForCity(db, input.address.city);
      if (!zone) issues.push("no_delivery_to_city");
      else delivery = { feeMinor: zone.feeMinor, freeOverMinor: zone.freeOverMinor };
    }
  }
  let pickup = null;
  if (input.fulfilment === "PICKUP") {
    if (!checkout.pickup) issues.push("pickup_off");
    if (input.pickupLocationId) {
      pickup = await db.pickupLocation.findFirst({ where: { id: input.pickupLocationId, isActive: true } });
      if (!pickup) issues.push("pickup_unknown");
    }
  }
  const giftCard = input.giftCardCode ? await findGiftCard(db, input.giftCardCode, svc.now()) : null;
  if (input.giftCardCode && !giftCard) issues.push("gift_card_invalid");
  const who = input.contact?.phone ? (parsePhone(input.contact.phone)?.e164 ?? null) : null;
  const codFee = input.paymentMethod === "COD" ? checkout.codFeeMinor : 0;
  const priced = await priceCart(svc, db, cart, locale, { delivery, codFeeMinor: codFee, giftWrap: input.giftWrap, giftCardBalanceMinor: giftCard?.balanceMinor ?? 0, who });

  const codAllowed = checkout.cashOnDelivery && (input.fulfilment !== "DELIVERY" || !zone || zone.codAllowed) && (checkout.codMaxMinor === 0 || priced.totals.totalMinor <= checkout.codMaxMinor);
  const providers = checkout.onlinePayment ? svc.payments.available().map((p) => ({ code: p.code, name: PROVIDER_LABELS[p.code][locale] })) : [];
  const methods: Method[] = [];
  if (providers.length) methods.push("ONLINE");
  if (codAllowed && input.fulfilment !== "PICKUP") methods.push("COD");
  // WhatsApp orders go to the shop's WhatsApp number, so they are offered only once it is set.
  if (checkout.whatsappOrdering && (await getSetting(db, "store")).whatsapp) methods.push("WHATSAPP");
  if (input.fulfilment === "PICKUP") methods.push("IN_STORE");
  if (input.paymentMethod && !methods.includes(input.paymentMethod) && priced.totals.totalMinor > 0) issues.push("payment_method_unavailable");
  if (priced.lines.length === 0) issues.push("cart_empty");
  if (priced.lines.some((l) => l.issue === "unavailable" || l.issue === "out_of_stock" || l.issue === "reduced")) issues.push("stock_changed");
  if (priced.totals.subtotalMinor < checkout.minOrderMinor) issues.push("below_minimum");
  // A code that stopped being valid (used up, or already used by this phone) must not vanish
  // silently at the last step: the shopper is told and can remove it.
  const couponReason = priced.coupon && !priced.coupon.applied ? (priced.coupon as { reason?: string }).reason : undefined;
  if (couponReason && ["unknown", "inactive", "expired", "not_started", "used_up", "already_used"].includes(couponReason)) issues.push(`coupon_${couponReason}`);
  return {
    priced,
    zone,
    pickup,
    giftCard,
    issues,
    view: {
      totals: priced.totals,
      coupon: priced.coupon,
      lines: priced.lines.map((l) => ({ key: l.key, name: l.name, variantName: l.variantName, quantity: l.quantity, available: l.available, unitMinor: l.unitMinor, totalMinor: l.totalMinor, issue: l.issue, toy: l.toy, image: l.image })),
      delivery: zone ? { zone: pickText(zone.name as LocalizedText, locale), feeMinor: zone.feeMinor, freeOverMinor: zone.freeOverMinor, etaDaysMin: zone.etaDaysMin, etaDaysMax: zone.etaDaysMax } : null,
      giftCard: giftCard ? { last4: giftCard.last4, balanceMinor: giftCard.balanceMinor, usedMinor: priced.totals.giftCardMinor } : null,
      methods,
      providers,
      giftWrap: checkout.giftWrap ? { priceMinor: checkout.giftWrapMinor } : null,
      guestCheckout: checkout.guestCheckout,
      issues,
    },
  };
}

function whatsappLink(phoneIn: string, text: string) {
  const p = parsePhone(phoneIn);
  if (!p) return null;
  return `https://wa.me/${p.e164.replace(/^\+/, "")}?text=${encodeURIComponent(text)}`;
}

/**
 * Places the order. Everything that must agree happens in one transaction: prices are taken from
 * the database, stock is taken with conditional updates, the coupon's use and the gift card's
 * balance are claimed with conditions too. Any failure rolls all of it back.
 */
export async function placeOrder(svc: Services, owner: { customerId?: string; guestToken?: string }, input: CheckoutInput, locale: Locale) {
  const checkout = await getSetting(svc.db, "checkout");
  if (!owner.customerId && !checkout.guestCheckout) throw new HttpError(401, "sign_in_required", "Sign in to place an order");
  const phone = parsePhone(input.contact.phone);
  if (!phone) throw badRequest("bad_phone", "Enter a local phone number");
  if (input.fulfilment === "DELIVERY" && !input.address) throw badRequest("address_required", "Enter the delivery address");
  if (input.fulfilment === "PICKUP" && !input.pickupLocationId) throw badRequest("pickup_required", "Choose where to pick up");
  if (input.paymentMethod === "IN_STORE" && input.fulfilment !== "PICKUP") throw badRequest("in_store_pickup_only", "Paying in the shop is for pickup orders");

  const effects = new StockEffects();
  const now = svc.now();
  const notes = await getSetting(svc.db, "notifications");
  const result = await svc.db.$transaction(
    async (tx) => {
      const cart = await findCart(tx, owner);
      if (!cart || cart.items.length === 0) throw conflict("cart_empty", "Your cart is empty");
      // Lock the gift card so two orders cannot both spend its balance.
      if (input.giftCardCode) {
        const card = await findGiftCard(tx, input.giftCardCode, now);
        if (card) await tx.$queryRaw`SELECT "id" FROM "GiftCard" WHERE "id" = ${card.id} FOR UPDATE`;
      }
      const q = await quote(svc, tx, cart, { ...input, contact: { ...input.contact, phone: phone.e164 } }, locale);
      const blocking = q.issues.filter((i) => i !== "stock_changed");
      if (blocking.length) throw badRequest(blocking[0]!, "The order cannot be placed as it is", { issues: q.issues });
      if (q.issues.includes("stock_changed")) throw conflict("stock_changed", "Some toys sold out or have fewer left. Check your cart.", { lines: q.view.lines.filter((l) => l.issue) });
      const t = q.priced.totals;
      if (q.priced.couponId && !t.coupon?.applied) throw badRequest("coupon_not_applicable", "The coupon does not apply to this cart");
      const method: Method = t.totalMinor === 0 ? (input.paymentMethod === "ONLINE" ? "ONLINE" : input.paymentMethod) : input.paymentMethod;

      // The customer: the signed-in one, or a guest record found by phone.
      let customerId = owner.customerId ?? null;
      if (!customerId) {
        const existing = await tx.customer.findFirst({ where: { phone: phone.e164, userId: null } });
        customerId = existing
          ? (await tx.customer.update({ where: { id: existing.id }, data: { name: input.contact.name, email: input.contact.email ?? existing.email, marketingOptIn: input.marketingOptIn || existing.marketingOptIn } })).id
          : (await tx.customer.create({ data: { name: input.contact.name, phone: phone.e164, email: input.contact.email ?? null, locale, marketingOptIn: Boolean(input.marketingOptIn) } })).id;
      }

      const number = await nextNumber(tx, "order");
      const paidNow = t.totalMinor === 0;
      const status = paidNow || method === "COD" || method === "IN_STORE" ? "CONFIRMED" : "PENDING_PAYMENT";
      const holdMinutes = method === "WHATSAPP" ? 24 * 60 : checkout.holdMinutes;
      const order = await tx.order.create({
        data: {
          number,
          status,
          channel: method === "WHATSAPP" ? "WHATSAPP" : "WEB",
          customerId,
          name: input.contact.name,
          email: input.contact.email ?? null,
          phone: phone.e164,
          locale,
          fulfilment: input.fulfilment,
          deliveryZoneId: q.zone?.id ?? null,
          pickupLocationId: q.pickup?.id ?? null,
          address: input.fulfilment === "DELIVERY" ? (input.address as never) : undefined,
          notes: input.notes?.slice(0, 500) ?? null,
          giftWrap: Boolean(input.giftWrap && checkout.giftWrap),
          giftMessage: input.giftMessage?.slice(0, 300) ?? null,
          paymentMethod: method,
          couponCode: t.coupon?.applied ? t.coupon.code : null,
          subtotalMinor: t.subtotalMinor,
          discountMinor: t.discountMinor,
          deliveryMinor: t.deliveryMinor,
          codFeeMinor: t.codFeeMinor,
          giftWrapMinor: t.giftWrapMinor,
          giftCardMinor: t.giftCardMinor,
          totalMinor: t.totalMinor,
          vatMinor: t.vatMinor,
          vatPercent: q.priced.vatPercent,
          trackingKeyHash: sha256(trackingKey(svc, number)),
          expiresAt: status === "PENDING_PAYMENT" ? new Date(now.getTime() + holdMinutes * 60_000) : null,
          paidAt: paidNow ? now : null,
          items: {
            create: q.priced.lines.map((l) => ({
              variantId: l.variantId,
              productId: l.productId,
              bundleId: l.bundleId,
              sku: l.sku,
              name: l.nameText as never,
              variantName: (l.variantText ?? (l.variantName ? { [locale]: l.variantName } : undefined)) as never,
              unitMinor: l.unitMinor,
              quantity: l.quantity,
              discountMinor: t.lineDiscounts[l.key] ?? 0,
              totalMinor: l.totalMinor - (t.lineDiscounts[l.key] ?? 0),
              toyId: l.toy?.id ?? null,
              toyVariant: l.toy?.variant ?? null,
              imageKey: null,
            })),
          },
          events: { create: { status, note: null, visibleToCustomer: true } },
        },
      });

      await takeForOrder(tx, effects, order.id, q.priced.lines.flatMap((l) => l.takes), notes.lowStockThreshold);

      if (t.coupon?.applied && q.priced.couponId) {
        const claimed = await tx.$executeRaw`UPDATE "Coupon" SET "usedCount" = "usedCount" + 1 WHERE "id" = ${q.priced.couponId} AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")`;
        if (claimed === 0) throw conflict("coupon_used_up", "This coupon has just been used up");
        await tx.couponRedemption.create({ data: { couponId: q.priced.couponId, orderId: order.id, who: phone.e164, amountMinor: t.discountMinor + (t.freeDelivery && q.zone ? q.zone.feeMinor : 0) } });
      }
      if (t.giftCardMinor > 0 && q.giftCard) {
        const spent = await tx.$executeRaw`UPDATE "GiftCard" SET "balanceMinor" = "balanceMinor" - ${t.giftCardMinor} WHERE "id" = ${q.giftCard.id} AND "balanceMinor" >= ${t.giftCardMinor} AND "status" = 'ACTIVE'`;
        if (spent === 0) throw conflict("gift_card_changed", "The gift card balance changed. Try again.");
        await tx.giftCardTransaction.create({ data: { giftCardId: q.giftCard.id, amountMinor: -t.giftCardMinor, kind: "REDEEM", orderId: order.id } });
        await tx.payment.create({ data: { orderId: order.id, provider: "GIFT_CARD", status: "CAPTURED", amountMinor: t.giftCardMinor, giftCardId: q.giftCard.id, capturedAt: now, environment: "live" } });
      }
      if (method === "COD" || method === "IN_STORE") await tx.payment.create({ data: { orderId: order.id, provider: "CASH", status: "PENDING", amountMinor: t.totalMinor, environment: "live" } });
      if (status === "CONFIRMED") await tx.customer.update({ where: { id: customerId }, data: { ordersCount: { increment: 1 }, spentMinor: { increment: t.totalMinor + t.giftCardMinor }, lastOrderAt: now } });
      if (paidNow) await issueInvoice(svc, tx, order.id);

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });

      const url = trackingUrl(svc, locale, number);
      const pickup = input.fulfilment === "PICKUP";
      const place = pickup ? pickText(q.pickup?.name as LocalizedText, locale) : "";
      const eta = q.zone ? `${q.zone.etaDaysMin}–${q.zone.etaDaysMax}` : "";
      if (method !== "ONLINE" || paidNow) {
        await notifyCustomer(tx, { email: order.email, phone: order.phone, locale, customerId }, "order_placed", { number, name: order.name, totalMinor: t.totalMinor + t.giftCardMinor, pickup, place, eta, url, ...paymentWords(method) });
        if (notes.newOrderAlerts && notes.ownerEmail) {
          await queueMessage(tx, { channel: "EMAIL", to: notes.ownerEmail, template: "staff_new_order", locale: "ar", payload: { number, name: order.name, totalMinor: t.totalMinor + t.giftCardMinor, items: t.itemCount, pickup, ...paymentWords(method), url: `${svc.env.PUBLIC_WEB_URL}/admin/orders/${order.id}` } });
        }
      }
      return { order, url, lines: q.priced.lines, totals: t, method };
    },
    { timeout: 20_000 },
  );

  await publishStock(svc, effects);
  svc.events.publish({ type: "order.created", orderId: result.order.id, number: result.order.number });
  void bumpMetric(svc, "order_placed", result.method, 1, result.totals.totalMinor + result.totals.giftCardMinor);

  const base = { number: result.order.number, status: result.order.status, totalMinor: result.order.totalMinor, trackingUrl: result.url, key: trackingKey(svc, result.order.number) };
  if (result.method === "ONLINE" && result.order.totalMinor > 0) {
    const provider = input.provider ?? svc.payments.available()[0]?.code;
    if (!provider) throw badRequest("provider_unavailable", "Online payment is not available");
    const pay = await startPayment(svc, { orderId: result.order.id, provider, locale });
    return { ...base, next: pay.kind === "redirect" ? { kind: "redirect" as const, url: pay.url } : { kind: "post" as const, url: pay.url, fields: pay.kind === "post" ? pay.fields : {} } };
  }
  if (result.method === "WHATSAPP") {
    const store = await getSetting(svc.db, "store");
    const money = (m: number) => formatMoney(m, "ILS", locale);
    const text = [
      `${pickText(store.name, locale)} – ${result.order.number}`,
      ...result.lines.map((l) => `• ${l.quantity}× ${l.name}${l.variantName ? ` (${l.variantName})` : ""} – ${money(l.totalMinor)}`),
      `= ${money(result.totals.totalMinor)}`,
      result.url,
    ].join("\n");
    const link = store.whatsapp ? whatsappLink(store.whatsapp, text) : null;
    return { ...base, next: { kind: "whatsapp" as const, url: link } };
  }
  return { ...base, next: { kind: "done" as const } };
}

/** Gift card balance check for the checkout page (rate limited: guessing codes gets nowhere). */
export async function giftCardBalance(svc: Services, code: string) {
  const card = await findGiftCard(svc.db, code, svc.now());
  if (!card) throw badRequest("gift_card_invalid", "This gift card code is not valid");
  return { last4: card.last4, balanceMinor: card.balanceMinor, expiresAt: card.expiresAt };
}

export const newGiftCode = () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = Buffer.from(randomToken(24), "base64url");
  let s = "";
  for (let i = 0; s.length < 16 && i < bytes.length; i++) s += alphabet[bytes[i]! % 32];
  return s;
};
