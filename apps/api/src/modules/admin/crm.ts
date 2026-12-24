import { Router } from "express";
import { z } from "zod";
import { formatGiftCode, localizedText, normalizeCouponCode, ORDER_STATUS_LABELS, pickText, type LocalizedText, type OrderStatus } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { audit } from "../../lib/audit";
import { sha256 } from "../../lib/crypto";
import { badRequest, conflict, notFound } from "../../lib/errors";
import { idParams, ok, route } from "../../lib/http";
import { getSetting } from "../../lib/settings";
import { newGiftCode } from "../checkout/service";
import { queueMessage } from "../notifications/outbox";

const T = ["Admin: customers & marketing"];
const money = z.number().int().min(0).max(100_000_000);

/** Customers, coupons, gift cards and newsletter subscribers. */
export function crmRoutes(svc: Services) {
  const r = Router();
  const db = svc.db;

  // ── Customers ──
  route(
    r,
    svc,
    { method: "get", path: "/api/v1/admin/customers", summary: "Customers (search by name, phone or email)", tags: T, access: "staff", permission: "customers.view", query: z.object({ q: z.string().trim().max(100).optional(), sort: z.enum(["recent", "spent", "orders"]).default("recent"), marketing: z.coerce.boolean().optional(), page: z.coerce.number().int().min(1).max(1000).default(1) }) },
    async ({ query }) => {
      const q = query.q;
      const digits = q?.replace(/\D/g, "").slice(-9);
      const where = {
        ...(query.marketing ? { marketingOptIn: true } : {}),
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { email: q.toLowerCase() }, ...(digits && digits.length >= 6 ? [{ phone: { contains: digits } }] : [])] } : {}),
      };
      const orderBy = query.sort === "spent" ? { spentMinor: "desc" as const } : query.sort === "orders" ? { ordersCount: "desc" as const } : { createdAt: "desc" as const };
      const [total, rows] = await Promise.all([db.customer.count({ where }), db.customer.findMany({ where, orderBy, skip: (query.page - 1) * 40, take: 40, select: { id: true, name: true, email: true, phone: true, locale: true, ordersCount: true, spentMinor: true, lastOrderAt: true, marketingOptIn: true, tags: true, userId: true, createdAt: true } })]);
      return { total, pages: Math.ceil(total / 40), rows: rows.map((c) => ({ ...c, hasAccount: Boolean(c.userId), userId: undefined })) };
    },
  );

  route(r, svc, { method: "get", path: "/api/v1/admin/customers/:id", summary: "A customer with orders, addresses, wishlist and gift cards", tags: T, access: "staff", permission: "customers.view", params: idParams }, async ({ req, params }) => {
    const c = await db.customer.findUnique({
      where: { id: params.id },
      include: { addresses: true, orders: { orderBy: { createdAt: "desc" }, take: 50, select: { id: true, number: true, status: true, totalMinor: true, createdAt: true, fulfilment: true } }, wishlist: { include: { product: { select: { slug: true, name: true } } }, take: 50 }, giftCards: { select: { id: true, last4: true, balanceMinor: true, status: true } }, user: { select: { email: true, lastLoginAt: true } } },
    });
    if (!c) throw notFound();
    const l = req.ctx.locale;
    return {
      ...c,
      orders: c.orders.map((o) => ({ ...o, statusLabel: pickText(ORDER_STATUS_LABELS[o.status as OrderStatus], l) })),
      wishlist: c.wishlist.map((w) => ({ slug: w.product.slug, name: pickText(w.product.name as LocalizedText, l) })),
      account: c.user ? { email: c.user.email, lastLoginAt: c.user.lastLoginAt } : null,
      user: undefined,
    };
  });

  route(r, svc, { method: "patch", path: "/api/v1/admin/customers/:id", summary: "Edit a customer's note and tags", tags: T, access: "staff", permission: "customers.manage", params: idParams, body: z.object({ note: z.string().trim().max(2000).nullable().optional(), tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(), name: z.string().trim().min(2).max(100).optional() }) }, async ({ req, params, body }) => {
    await db.customer.update({ where: { id: params.id }, data: body });
    await audit(svc, req, { action: "customer.update", entity: "Customer", entityId: params.id, summary: Object.keys(body).join(", ") });
    return ok;
  });

  // ── Coupons ──
  const couponBody = z
    .object({
      code: z.string().trim().min(3).max(30),
      kind: z.enum(["PERCENT", "FIXED", "FREE_DELIVERY"]),
      value: z.number().int().min(0).max(100_000_000).default(0),
      description: localizedText(200).optional(),
      minSubtotalMinor: money.default(0),
      maxDiscountMinor: money.nullable().optional(),
      productIds: z.array(z.string().max(40)).max(200).default([]),
      categoryIds: z.array(z.string().max(40)).max(50).default([]),
      startsAt: z.coerce.date().nullable().optional(),
      endsAt: z.coerce.date().nullable().optional(),
      usageLimit: z.number().int().min(1).max(1_000_000).nullable().optional(),
      perCustomerLimit: z.number().int().min(1).max(1000).nullable().optional(),
      isActive: z.boolean().default(true),
    })
    .refine((b) => b.kind !== "PERCENT" || (b.value >= 1 && b.value <= 100), { message: "A percentage is between 1 and 100", path: ["value"] })
    .refine((b) => b.kind !== "FIXED" || b.value >= 1, { message: "Enter the amount off", path: ["value"] })
    .refine((b) => !b.startsAt || !b.endsAt || b.endsAt > b.startsAt, { message: "The end must be after the start", path: ["endsAt"] });
  const couponData = (b: z.infer<typeof couponBody>) => ({ ...b, code: normalizeCouponCode(b.code), description: (b.description ?? undefined) as never, maxDiscountMinor: b.maxDiscountMinor ?? null, startsAt: b.startsAt ?? null, endsAt: b.endsAt ?? null, usageLimit: b.usageLimit ?? null, perCustomerLimit: b.perCustomerLimit ?? null, value: b.kind === "FREE_DELIVERY" ? 0 : b.value });

  route(r, svc, { method: "get", path: "/api/v1/admin/coupons", summary: "Coupons with how often they were used and the discount given", tags: T, access: "staff", permission: "marketing.manage" }, async () => {
    const rows = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });
    const sums = await db.couponRedemption.groupBy({ by: ["couponId"], _sum: { amountMinor: true } });
    return rows.map((c) => ({ ...c, discountGivenMinor: sums.find((s) => s.couponId === c.id)?._sum.amountMinor ?? 0 }));
  });
  route(r, svc, { method: "post", path: "/api/v1/admin/coupons", summary: "Create a coupon", tags: T, access: "staff", permission: "marketing.manage", body: couponBody, status: 201 }, async ({ req, body }) => {
    const data = couponData(body);
    if (await db.coupon.findUnique({ where: { code: data.code } })) throw conflict("code_taken", "A coupon with this code exists");
    const c = await db.coupon.create({ data });
    await audit(svc, req, { action: "coupon.create", entity: "Coupon", entityId: c.id, summary: data.code, after: data });
    return { id: c.id };
  });
  route(r, svc, { method: "put", path: "/api/v1/admin/coupons/:id", summary: "Edit a coupon", tags: T, access: "staff", permission: "marketing.manage", params: idParams, body: couponBody }, async ({ req, params, body }) => {
    const data = couponData(body);
    const other = await db.coupon.findUnique({ where: { code: data.code } });
    if (other && other.id !== params.id) throw conflict("code_taken", "A coupon with this code exists");
    const before = await db.coupon.findUnique({ where: { id: params.id } });
    if (!before) throw notFound();
    if (data.usageLimit != null && data.usageLimit < before.usedCount) throw badRequest("limit_below_used", `It was already used ${before.usedCount} times`);
    await db.coupon.update({ where: { id: params.id }, data });
    await audit(svc, req, { action: "coupon.update", entity: "Coupon", entityId: params.id, summary: data.code, before, after: data });
    return ok;
  });

  // ── Gift cards ── (the code is shown once when issued; only its hash is kept)
  route(r, svc, { method: "get", path: "/api/v1/admin/gift-cards", summary: "Gift cards and their balances", tags: T, access: "staff", permission: "giftcards.manage", query: z.object({ q: z.string().trim().max(20).optional() }) }, async ({ query }) => {
    const rows = await db.giftCard.findMany({ where: query.q ? { last4: query.q.toUpperCase().slice(-4) } : {}, orderBy: { createdAt: "desc" }, take: 200, include: { customer: { select: { id: true, name: true } }, transactions: { orderBy: { createdAt: "desc" }, take: 10 } } });
    return rows.map((g) => ({ ...g, codeHash: undefined }));
  });
  route(
    r,
    svc,
    {
      method: "post",
      path: "/api/v1/admin/gift-cards",
      summary: "Issue a gift card (the full code is returned once)",
      tags: T,
      access: "staff",
      permission: "giftcards.manage",
      sensitive: true,
      body: z.object({ amountMinor: z.number().int().min(1000).max(500_000), expiresAt: z.coerce.date().nullable().optional(), email: z.string().email().max(200).optional(), recipientName: z.string().trim().max(80).optional(), message: z.string().trim().max(300).optional(), customerId: z.string().max(40).optional(), note: z.string().trim().max(300).optional() }),
      status: 201,
    },
    async ({ req, body }) => {
      let code = newGiftCode();
      while (await db.giftCard.findUnique({ where: { codeHash: sha256(code) } })) code = newGiftCode();
      const card = await db.$transaction(async (tx) => {
        const g = await tx.giftCard.create({ data: { codeHash: sha256(code), last4: code.slice(-4), initialMinor: body.amountMinor, balanceMinor: body.amountMinor, expiresAt: body.expiresAt ?? null, customerId: body.customerId ?? null, issuedToEmail: body.email?.toLowerCase() ?? null, note: body.note ?? null, createdById: req.ctx.staff!.id } });
        await tx.giftCardTransaction.create({ data: { giftCardId: g.id, amountMinor: body.amountMinor, kind: "ISSUE", actorId: req.ctx.staff!.id } });
        if (body.email) {
          const store = await getSetting(tx, "store");
          await queueMessage(tx, { channel: "EMAIL", to: body.email, template: "gift_card", locale: req.ctx.locale, payload: { code: formatGiftCode(code), amountMinor: body.amountMinor, name: body.recipientName ?? "", message: body.message ?? "", store: pickText(store.name as LocalizedText, req.ctx.locale), url: svc.env.PUBLIC_WEB_URL, expires: body.expiresAt ? body.expiresAt.toISOString().slice(0, 10) : "" } });
        }
        return g;
      });
      await audit(svc, req, { action: "giftcard.issue", entity: "GiftCard", entityId: card.id, summary: `…${card.last4} ${body.amountMinor}` });
      return { id: card.id, code: formatGiftCode(code), last4: card.last4 };
    },
  );
  route(r, svc, { method: "post", path: "/api/v1/admin/gift-cards/:id/adjust", summary: "Add to, take from or cancel a gift card", tags: T, access: "staff", permission: "giftcards.manage", sensitive: true, params: idParams, body: z.object({ deltaMinor: z.number().int().min(-500_000).max(500_000).default(0), cancel: z.boolean().default(false), note: z.string().trim().min(2).max(300) }) }, async ({ req, params, body }) => {
    const g = await db.giftCard.findUnique({ where: { id: params.id } });
    if (!g) throw notFound();
    await db.$transaction(async (tx) => {
      if (body.cancel) await tx.giftCard.update({ where: { id: g.id }, data: { status: "CANCELLED", note: body.note } });
      else {
        const next = g.balanceMinor + body.deltaMinor;
        if (next < 0) throw badRequest("bad_amount", "The balance cannot go below zero");
        await tx.giftCard.update({ where: { id: g.id }, data: { balanceMinor: next, initialMinor: Math.max(g.initialMinor, next), note: body.note } });
        await tx.giftCardTransaction.create({ data: { giftCardId: g.id, amountMinor: body.deltaMinor, kind: "ADJUST", actorId: req.ctx.staff!.id } });
      }
    });
    await audit(svc, req, { action: body.cancel ? "giftcard.cancel" : "giftcard.adjust", entity: "GiftCard", entityId: g.id, summary: `${body.deltaMinor}: ${body.note}` });
    return ok;
  });

  // ── Newsletter ──
  route(r, svc, { method: "get", path: "/api/v1/admin/newsletter", summary: "Confirmed newsletter subscribers", tags: T, access: "staff", permission: "customers.view" }, async () => {
    const [active, left] = await Promise.all([db.newsletterSubscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { createdAt: "desc" }, take: 500 }), db.newsletterSubscriber.count({ where: { unsubscribedAt: { not: null } } })]);
    return { total: active.length, unsubscribed: left, rows: active };
  });

  return r;
}
