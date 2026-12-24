import { canMoveOrder, ORDER_STATUS_LABELS, orderTimeline, PAYMENT_METHOD_LABELS, pickText, type Fulfilment, type Locale, type LocalizedText, type OrderStatus } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { hmac, safeEqual, sha256 } from "../../lib/crypto";
import type { Tx } from "../../lib/db";
import { conflict, notFound } from "../../lib/errors";
import { nextNumber } from "../../lib/numbering";
import { getSetting } from "../../lib/settings";
import { publishStock, releaseOrder, StockEffects, takeForOrder } from "../inventory/service";
import { notifyCustomer, queueMessage } from "../notifications/outbox";
import { toyRef } from "../../lib/toys";

const L = (status: OrderStatus) => ORDER_STATUS_LABELS[status];

/**
 * The key in an order's tracking link: a keyed hash of the order number, so every message can
 * carry the link without the key being stored (the order keeps only its hash).
 */
export function trackingKey(svc: Services, number: string) {
  return hmac(svc.env.appSecret, `track:${number}`, "base64url").slice(0, 32);
}

export function trackingUrl(svc: Services, locale: string, number: string) {
  return `${svc.env.PUBLIC_WEB_URL}/${locale}/orders/${encodeURIComponent(number)}?key=${encodeURIComponent(trackingKey(svc, number))}`;
}

/** Payment wording for messages, per language. */
export function paymentWords(method: string) {
  const m = PAYMENT_METHOD_LABELS[method as keyof typeof PAYMENT_METHOD_LABELS];
  return { paymentEn: m?.en ?? method, paymentAr: m?.ar ?? method, paymentHe: m?.he ?? method };
}

/**
 * Issues the invoice-receipt of an order (once). Numbers come from a gapless counter in the same
 * transaction. The document is frozen: later edits to products or settings do not change it.
 */
export async function issueInvoice(svc: Services, tx: Tx, orderId: string, kind: "INVOICE_RECEIPT" | "CREDIT_NOTE" = "INVOICE_RECEIPT", amountMinor?: number) {
  if (kind === "INVOICE_RECEIPT") {
    const existing = await tx.invoice.findFirst({ where: { orderId, kind } });
    if (existing) return existing;
  }
  const o = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, payments: true } });
  const store = await getSetting(tx, "store");
  const number = await nextNumber(tx, kind === "CREDIT_NOTE" ? "credit" : "invoice");
  const total = kind === "CREDIT_NOTE" ? -(amountMinor ?? o.totalMinor + o.giftCardMinor) : o.totalMinor + o.giftCardMinor;
  const data = {
    seller: { name: store.name, legalName: store.legalName, companyNumber: store.companyNumber, address: store.address, phone: store.phone, email: store.email },
    buyer: { name: o.name, phone: o.phone, email: o.email },
    order: o.number,
    lines: o.items.map((i) => ({ sku: i.sku, name: i.name, variant: i.variantName, quantity: i.quantity, unitMinor: i.unitMinor, discountMinor: i.discountMinor, totalMinor: i.totalMinor })),
    subtotalMinor: o.subtotalMinor,
    discountMinor: o.discountMinor,
    deliveryMinor: o.deliveryMinor,
    codFeeMinor: o.codFeeMinor,
    giftWrapMinor: o.giftWrapMinor,
    totalMinor: total,
    vatPercent: o.vatPercent,
    vatMinor: kind === "CREDIT_NOTE" ? -Math.round(Math.abs(total) - Math.abs(total) / (1 + o.vatPercent / 100)) : Math.round(total - total / (1 + o.vatPercent / 100)),
    payments: o.payments.filter((p) => p.status === "CAPTURED" || p.status === "PARTIALLY_REFUNDED" || p.status === "REFUNDED").map((p) => ({ provider: p.provider, amountMinor: p.amountMinor, cardLast4: p.cardLast4 })),
  };
  return tx.invoice.create({ data: { number, kind, orderId, data: data as never, issuedAt: svc.now() } });
}

async function addEvent(tx: Tx, orderId: string, status: OrderStatus | null, note: string | null, actorId: string | null, visible = true) {
  await tx.orderEvent.create({ data: { orderId, status, note, actorId, visibleToCustomer: visible } });
}

/** Customer counters (orders, money spent) for the CRM. */
async function countCustomer(tx: Tx, customerId: string | null, totalMinor: number, at: Date) {
  if (!customerId) return;
  await tx.customer.update({ where: { id: customerId }, data: { ordersCount: { increment: 1 }, spentMinor: { increment: totalMinor }, lastOrderAt: at } });
}

/**
 * A card payment was captured. The order is confirmed; if its payment time had already run out
 * and the stock went back on sale, the units are taken again, and if that is no longer possible
 * the payment must be refunded (the caller does it after the transaction).
 */
export async function markOrderPaid(svc: Services, tx: Tx, effects: StockEffects, orderId: string): Promise<{ refundNeeded: boolean }> {
  await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
  const o = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, pickupLocation: true, deliveryZone: true } });
  if (o.status !== "PENDING_PAYMENT" && o.status !== "CANCELLED") return { refundNeeded: false };
  const now = svc.now();
  if (o.status === "CANCELLED") {
    const notes = await getSetting(tx, "notifications");
    try {
      const lines = o.items.filter((i) => i.variantId).map((i) => ({ variantId: i.variantId!, quantity: i.quantity }));
      await takeForOrder(tx, effects, o.id, lines, notes.lowStockThreshold);
    } catch {
      await addEvent(tx, o.id, null, "Paid after the payment time ran out and the toys were sold: refunding", null, false);
      return { refundNeeded: true };
    }
  }
  await tx.order.update({ where: { id: o.id }, data: { status: "CONFIRMED", paidAt: now, expiresAt: null, cancelledAt: null, cancelReason: null } });
  await addEvent(tx, o.id, "CONFIRMED", null, null);
  await countCustomer(tx, o.customerId, o.totalMinor + o.giftCardMinor, now);
  await issueInvoice(svc, tx, o.id);
  const url = trackingUrl(svc, o.locale, o.number);
  const pickup = o.fulfilment === "PICKUP";
  await notifyCustomer(tx, { email: o.email, phone: o.phone, locale: o.locale, customerId: o.customerId }, "order_paid", {
    number: o.number,
    name: o.name,
    paidMinor: o.totalMinor,
    pickup,
    place: pickup ? pickText(o.pickupLocation?.name as LocalizedText, o.locale as Locale) : "",
    eta: o.deliveryZone ? `${o.deliveryZone.etaDaysMin}–${o.deliveryZone.etaDaysMax}` : "",
    url,
  });
  const notes = await getSetting(tx, "notifications");
  if (notes.newOrderAlerts && notes.ownerEmail) {
    await queueMessage(tx, { channel: "EMAIL", to: notes.ownerEmail, template: "staff_new_order", locale: "ar", payload: { number: o.number, name: o.name, totalMinor: o.totalMinor + o.giftCardMinor, items: o.items.reduce((n, i) => n + i.quantity, 0), pickup, ...paymentWords(o.paymentMethod), url: `${svc.env.PUBLIC_WEB_URL}/admin/orders/${o.id}` } });
  }
  return { refundNeeded: false };
}

/**
 * Cancels an order and gives everything back: stock, coupon use, and gift card money. Paid card
 * amounts are refunded by the caller (refundPayment), which needs the provider.
 */
export async function cancelOrder(svc: Services, tx: Tx, effects: StockEffects, orderId: string, reason: string, actorId: string | null) {
  await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
  const o = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { redemption: true, payments: true } });
  if (o.status === "CANCELLED" || o.status === "REFUNDED" || o.status === "COMPLETED") throw conflict("not_cancellable", "This order can no longer be cancelled");
  await releaseOrder(tx, effects, o.id, "CANCELLED", actorId);
  if (o.redemption) {
    await tx.coupon.update({ where: { id: o.redemption.couponId }, data: { usedCount: { decrement: 1 } } });
    await tx.couponRedemption.delete({ where: { id: o.redemption.id } });
  }
  for (const p of o.payments) {
    if (p.provider === "GIFT_CARD" && p.giftCardId && p.status === "CAPTURED") {
      await tx.giftCard.update({ where: { id: p.giftCardId }, data: { balanceMinor: { increment: p.amountMinor - p.refundedMinor } } });
      await tx.giftCardTransaction.create({ data: { giftCardId: p.giftCardId, amountMinor: p.amountMinor - p.refundedMinor, kind: "REFUND", orderId: o.id, actorId } });
      await tx.payment.update({ where: { id: p.id }, data: { status: "REFUNDED", refundedMinor: p.amountMinor } });
    } else if (p.status === "PENDING") {
      await tx.payment.update({ where: { id: p.id }, data: { status: "CANCELLED" } });
    }
  }
  await tx.order.update({ where: { id: o.id }, data: { status: "CANCELLED", cancelledAt: svc.now(), cancelReason: reason.slice(0, 300), expiresAt: null } });
  await addEvent(tx, o.id, "CANCELLED", reason, actorId);
  return o;
}

/** Online orders whose payment time ran out. Asks the provider once more before giving up. */
export async function expireOrders(svc: Services, refresh: (paymentId: string) => Promise<unknown>) {
  const due = await svc.db.order.findMany({ where: { status: "PENDING_PAYMENT", expiresAt: { lt: svc.now() } }, include: { payments: { where: { status: "PENDING" } } }, take: 50 });
  let expired = 0;
  for (const o of due) {
    for (const p of o.payments) if (p.provider !== "GIFT_CARD") await refresh(p.id).catch(() => undefined);
    const effects = new StockEffects();
    const done = await svc.db.$transaction(async (tx) => {
      const fresh = await tx.order.findUniqueOrThrow({ where: { id: o.id } });
      if (fresh.status !== "PENDING_PAYMENT") return false;
      await cancelOrder(svc, tx, effects, o.id, "The time to pay ran out", null);
      return true;
    });
    await publishStock(svc, effects);
    if (done) {
      expired++;
      svc.events.publish({ type: "order.updated", orderId: o.id, number: o.number });
    }
  }
  return expired;
}

/** Staff move an order along (preparing, ready, on its way, completed). */
export async function moveOrder(svc: Services, orderId: string, to: OrderStatus, input: { note?: string | null; courier?: string | null; trackingCode?: string | null; notify?: boolean }, actorId: string) {
  const effects = new StockEffects();
  const order = await svc.db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (to === "CANCELLED") return cancelOrder(svc, tx, effects, o.id, input.note || "Cancelled by the shop", actorId);
    if (!canMoveOrder(o.status as OrderStatus, to, o.fulfilment as Fulfilment)) throw conflict("bad_transition", `An order cannot go from ${o.status} to ${to}`);
    const now = svc.now();
    const data: Record<string, unknown> = { status: to };
    if (input.courier !== undefined) data.courier = input.courier;
    if (input.trackingCode !== undefined) data.trackingCode = input.trackingCode;
    if (o.status === "PENDING_PAYMENT" && to === "CONFIRMED") {
      // Confirmed by hand (a WhatsApp order agreed with the customer): stock stays taken.
      data.expiresAt = null;
      await countCustomer(tx, o.customerId, o.totalMinor + o.giftCardMinor, now);
    }
    if (to === "COMPLETED") {
      data.completedAt = now;
      // Cash collected on delivery or in the shop.
      const cash = await tx.payment.findFirst({ where: { orderId: o.id, provider: "CASH", status: "PENDING" } });
      if (cash) await tx.payment.update({ where: { id: cash.id }, data: { status: "CAPTURED", capturedAt: now } });
      if (!o.paidAt) data.paidAt = now;
      await tx.product.updateMany({ where: { id: { in: (await tx.orderItem.findMany({ where: { orderId: o.id }, select: { productId: true } })).map((i) => i.productId).filter((x): x is string => Boolean(x)) } }, data: { salesCount: { increment: 1 } } });
    }
    await tx.order.update({ where: { id: o.id }, data });
    await addEvent(tx, o.id, to, input.note ?? null, actorId);
    if (to === "COMPLETED") await issueInvoice(svc, tx, o.id);
    if (input.notify !== false) {
      await notifyCustomer(tx, { email: o.email, phone: o.phone, locale: o.locale, customerId: o.customerId }, "order_status", {
        number: o.number,
        name: o.name,
        statusEn: L(to).en,
        statusAr: L(to).ar,
        statusHe: L(to).he,
        note: input.note ?? "",
        courier: input.courier ?? o.courier ?? "",
        trackingCode: input.trackingCode ?? o.trackingCode ?? "",
        url: trackingUrl(svc, o.locale, o.number),
      });
    }
    return o;
  });
  await publishStock(svc, effects);
  svc.events.publish({ type: "order.updated", orderId, number: order.number });
  return order;
}

/** Finds an order the visitor may see: their own, or with the key from the tracking link. */
export async function findTrackable(svc: Services, number: string, opts: { key?: string; phone?: string; customerId?: string }) {
  const o = await svc.db.order.findUnique({ where: { number } });
  if (!o) throw notFound("order_not_found", "No order with this number");
  const byCustomer = opts.customerId && o.customerId === opts.customerId;
  const byKey = opts.key && safeEqual(sha256(opts.key), o.trackingKeyHash);
  const byPhone = opts.phone && o.phone === opts.phone;
  if (!byCustomer && !byKey && !byPhone) throw notFound("order_not_found", "No order with this number");
  return o;
}

export async function orderView(svc: Services, orderId: string, locale: Locale) {
  const o = await svc.db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true, events: { where: { visibleToCustomer: true }, orderBy: { createdAt: "asc" } }, pickupLocation: true, deliveryZone: true, invoices: { select: { number: true, kind: true, issuedAt: true } }, payments: { select: { provider: true, status: true, amountMinor: true } } },
  });
  const status = o.status as OrderStatus;
  const timeline = orderTimeline(o.fulfilment as Fulfilment).map((s) => {
    const ev = o.events.find((e) => e.status === s);
    return { status: s, label: pickText(L(s), locale), at: ev?.createdAt ?? null, done: Boolean(ev) };
  });
  const address = (o.address ?? null) as { city?: string; street?: string; building?: string; apartment?: string } | null;
  return {
    number: o.number,
    status,
    statusLabel: pickText(L(status), locale),
    createdAt: o.createdAt,
    fulfilment: o.fulfilment,
    paymentMethod: o.paymentMethod,
    paymentLabel: pickText(PAYMENT_METHOD_LABELS[o.paymentMethod as keyof typeof PAYMENT_METHOD_LABELS], locale),
    canPay: status === "PENDING_PAYMENT" && o.paymentMethod === "ONLINE" && (!o.expiresAt || o.expiresAt > svc.now()) && o.totalMinor > 0,
    expiresAt: o.expiresAt,
    name: o.name,
    phone: o.phone.replace(/^(\+\d{3})\d+(\d{3})$/, "$1•••••$2"),
    address: address ? { city: address.city, street: address.street, building: address.building, apartment: address.apartment } : null,
    pickup: o.pickupLocation ? { name: pickText(o.pickupLocation.name as LocalizedText, locale), address: pickText(o.pickupLocation.address as LocalizedText, locale), hours: pickText(o.pickupLocation.hours as LocalizedText, locale), phone: o.pickupLocation.phone, mapUrl: o.pickupLocation.mapUrl } : null,
    eta: o.deliveryZone ? { min: o.deliveryZone.etaDaysMin, max: o.deliveryZone.etaDaysMax } : null,
    courier: o.courier,
    trackingCode: o.trackingCode,
    giftWrap: o.giftWrap,
    giftMessage: o.giftMessage,
    items: o.items.map((i) => ({ sku: i.sku, name: pickText(i.name as LocalizedText, locale), variant: pickText(i.variantName as LocalizedText, locale), quantity: i.quantity, unitMinor: i.unitMinor, totalMinor: i.totalMinor, discountMinor: i.discountMinor, toy: toyRef(i.toyId, i.toyVariant), image: i.imageKey ? svc.storage.publicUrl(i.imageKey) : null })),
    totals: { subtotalMinor: o.subtotalMinor, discountMinor: o.discountMinor, deliveryMinor: o.deliveryMinor, codFeeMinor: o.codFeeMinor, giftWrapMinor: o.giftWrapMinor, giftCardMinor: o.giftCardMinor, totalMinor: o.totalMinor, vatMinor: o.vatMinor, vatPercent: o.vatPercent },
    couponCode: o.couponCode,
    timeline,
    events: o.events.map((e) => ({ status: e.status, label: e.status ? pickText(L(e.status as OrderStatus), locale) : null, note: e.note, at: e.createdAt })),
    invoices: o.invoices,
  };
}
