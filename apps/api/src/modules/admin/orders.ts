import { Router } from "express";
import { z } from "zod";
import { formatAddress, formatMoney, ORDER_STATUS_LABELS, ORDER_STATUSES, ORDER_TRANSITIONS, canMoveOrder, PAYMENT_METHOD_LABELS, pickText, type Address, type Fulfilment, type LocalizedText, type OrderStatus } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { audit } from "../../lib/audit";
import { badRequest, notFound } from "../../lib/errors";
import { idParams, ok, route } from "../../lib/http";
import { getSetting } from "../../lib/settings";
import { publishStock, StockEffects } from "../inventory/service";
import { cancelOrder, issueInvoice, moveOrder } from "../orders/service";
import { refreshPayment, refundPayment } from "../payments/service";

const T = ["Admin: orders"];
const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function orderAdminRoutes(svc: Services) {
  const r = Router();
  const db = svc.db;

  const listQuery = z.object({
    status: z.enum(ORDER_STATUSES).optional(),
    q: z.string().trim().max(100).optional(),
    fulfilment: z.enum(["DELIVERY", "PICKUP"]).optional(),
    paymentMethod: z.enum(["ONLINE", "COD", "WHATSAPP", "GIFT_CARD", "IN_STORE"]).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page: z.coerce.number().int().min(1).max(2000).default(1),
  });
  const whereOf = (query: z.infer<typeof listQuery>) => {
    const q = query.q;
    const digits = q?.replace(/\D/g, "").slice(-9);
    return {
      status: query.status,
      fulfilment: query.fulfilment,
      paymentMethod: query.paymentMethod,
      createdAt: { gte: query.from, lt: query.to },
      ...(q ? { OR: [{ number: q.toUpperCase() }, { email: q.toLowerCase() }, ...(digits && digits.length >= 6 ? [{ phone: { contains: digits } }] : []), { name: { contains: q, mode: "insensitive" as const } }] } : {}),
    };
  };

  route(r, svc, { method: "get", path: "/api/v1/admin/orders", summary: "Orders, newest first, with filters and counts per status", tags: T, access: "staff", permission: "orders.view", query: listQuery }, async ({ req, query }) => {
    const where = whereOf(query);
    const [total, rows, counts] = await Promise.all([
      db.order.count({ where }),
      db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (query.page - 1) * 30, take: 30, select: { id: true, number: true, status: true, channel: true, name: true, phone: true, fulfilment: true, paymentMethod: true, totalMinor: true, giftCardMinor: true, createdAt: true, paidAt: true, expiresAt: true, _count: { select: { items: true } }, deliveryZone: { select: { name: true } } } }),
      db.order.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    const l = req.ctx.locale;
    return {
      total,
      pages: Math.ceil(total / 30),
      rows: rows.map((o) => ({ ...o, zone: o.deliveryZone ? pickText(o.deliveryZone.name as LocalizedText, l) : null, deliveryZone: undefined, statusLabel: pickText(ORDER_STATUS_LABELS[o.status as OrderStatus], l), paymentLabel: pickText(PAYMENT_METHOD_LABELS[o.paymentMethod], l) })),
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
    };
  });

  route(r, svc, { method: "get", path: "/api/v1/admin/orders/:id", summary: "An order with items, payments, refunds, events and invoices", tags: T, access: "staff", permission: "orders.view", params: idParams }, async ({ req, params }) => {
    const o = await db.order.findUnique({
      where: { id: params.id },
      include: {
        items: { include: { variant: { select: { stock: true, barcode: true, product: { select: { id: true, slug: true } } } } } },
        events: { orderBy: { createdAt: "asc" } },
        payments: { include: { refunds: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "asc" } },
        invoices: { select: { id: true, number: true, kind: true, issuedAt: true } },
        deliveryZone: { select: { name: true } },
        pickupLocation: { select: { name: true } },
        customer: { select: { id: true, name: true, ordersCount: true, spentMinor: true, tags: true, note: true } },
        redemption: { include: { coupon: { select: { code: true, kind: true } } } },
      },
    });
    if (!o) throw notFound();
    const l = req.ctx.locale;
    const actors = await db.user.findMany({ where: { id: { in: [...new Set(o.events.map((e) => e.actorId).filter((x): x is string => Boolean(x)))] } }, select: { id: true, name: true } });
    return {
      ...o,
      trackingKeyHash: undefined,
      statusLabel: pickText(ORDER_STATUS_LABELS[o.status as OrderStatus], l),
      paymentLabel: pickText(PAYMENT_METHOD_LABELS[o.paymentMethod], l),
      zone: o.deliveryZone ? pickText(o.deliveryZone.name as LocalizedText, l) : null,
      pickup: o.pickupLocation ? pickText(o.pickupLocation.name as LocalizedText, l) : null,
      address: o.address ? { ...(o.address as Address), line: formatAddress(o.address as Address) } : null,
      next: ORDER_TRANSITIONS[o.status as OrderStatus].filter((s) => s === "CANCELLED" || canMoveOrder(o.status as OrderStatus, s, o.fulfilment as Fulfilment)),
      items: o.items.map((i) => ({ ...i, name: pickText(i.name as LocalizedText, l), variantName: i.variantName ? pickText(i.variantName as LocalizedText, l) : null })),
      events: o.events.map((e) => ({ ...e, actor: actors.find((a) => a.id === e.actorId)?.name ?? null })),
      refundable: o.payments.filter((p) => p.status === "CAPTURED" || p.status === "PARTIALLY_REFUNDED").map((p) => ({ paymentId: p.id, provider: p.provider, leftMinor: p.amountMinor - p.refundedMinor })),
    };
  });

  route(
    r,
    svc,
    {
      method: "post",
      path: "/api/v1/admin/orders/:id/status",
      summary: "Move an order on (preparing, ready for pickup, out for delivery with courier, completed) or cancel it",
      tags: T,
      access: "staff",
      permission: "orders.manage",
      params: idParams,
      body: z.object({ status: z.enum(ORDER_STATUSES), note: z.string().trim().max(500).optional(), courier: z.string().trim().max(60).optional(), trackingCode: z.string().trim().max(80).optional(), notify: z.boolean().default(true) }),
    },
    async ({ req, params, body }) => {
      if (body.status === "REFUNDED") throw badRequest("use_refund", "Use refund for this");
      await moveOrder(svc, params.id, body.status, { note: body.note ?? null, courier: body.courier ?? null, trackingCode: body.trackingCode ?? null, notify: body.notify }, req.ctx.staff!.id);
      await audit(svc, req, { action: "order.status", entity: "Order", entityId: params.id, summary: body.status });
      return ok;
    },
  );

  route(r, svc, { method: "post", path: "/api/v1/admin/orders/:id/note", summary: "Add a note to the order's history (staff only or shown to the customer)", tags: T, access: "staff", permission: "orders.manage", params: idParams, body: z.object({ note: z.string().trim().min(1).max(1000), visibleToCustomer: z.boolean().default(false) }) }, async ({ req, params, body }) => {
    await db.orderEvent.create({ data: { orderId: params.id, note: body.note, visibleToCustomer: body.visibleToCustomer, actorId: req.ctx.staff!.id } });
    return ok;
  });

  route(
    r,
    svc,
    {
      method: "post",
      path: "/api/v1/admin/orders/:id/refund",
      summary: "Refund a payment of the order (all or part); a full refund of a paid order cancels it and returns the toys to stock",
      tags: T,
      access: "staff",
      permission: "orders.refund",
      sensitive: true,
      params: idParams,
      body: z.object({ paymentId: z.string().max(40), amountMinor: z.number().int().min(1).nullable().default(null), reason: z.string().trim().min(2).max(300), restock: z.boolean().default(true) }),
    },
    async ({ req, params, body }) => {
      const o = await db.order.findUnique({ where: { id: params.id }, include: { payments: true } });
      if (!o) throw notFound();
      const pay = o.payments.find((p) => p.id === body.paymentId);
      if (!pay) throw badRequest("bad_payment", "This payment is not part of the order");
      const refund = await refundPayment(svc, pay.id, body.amountMinor, body.reason, req.ctx.staff!.id);
      const after = await db.payment.findMany({ where: { orderId: o.id } });
      const allBack = after.every((p) => p.status !== "CAPTURED" && p.status !== "PARTIALLY_REFUNDED" && p.status !== "PENDING");
      const effects = new StockEffects();
      await db.$transaction(async (tx) => {
        await tx.orderEvent.create({ data: { orderId: o.id, note: `Refund ${formatMoney(refund.amountMinor, "ILS", "en")}: ${body.reason}`, visibleToCustomer: true, actorId: req.ctx.staff!.id } });
        if (o.paidAt) await issueInvoice(svc, tx, o.id, "CREDIT_NOTE", refund.amountMinor);
        if (allBack && o.status !== "CANCELLED" && o.status !== "REFUNDED") {
          if (body.restock && o.status !== "COMPLETED") await cancelOrder(svc, tx, effects, o.id, body.reason, req.ctx.staff!.id);
          await tx.order.update({ where: { id: o.id }, data: { status: "REFUNDED" } });
          await tx.orderEvent.create({ data: { orderId: o.id, status: "REFUNDED", visibleToCustomer: true, actorId: req.ctx.staff!.id } });
        }
      });
      await publishStock(svc, effects);
      await audit(svc, req, { action: "order.refund", entity: "Order", entityId: o.id, summary: `${refund.amountMinor} (${refund.status})` });
      svc.events.publish({ type: "order.updated", orderId: o.id, number: o.number });
      return { refundId: refund.id, status: refund.status, amountMinor: refund.amountMinor };
    },
  );

  route(r, svc, { method: "post", path: "/api/v1/admin/payments/:id/refresh", summary: "Ask the payment provider where a payment stands", tags: T, access: "staff", permission: "orders.manage", params: idParams }, async ({ params }) => refreshPayment(svc, params.id));

  // Printable packing slip / delivery note for the courier, in the order's language.
  r.get("/api/v1/admin/orders/:id/slip", async (req, res, next) => {
    try {
      const staff = req.ctx.staff;
      if (!staff?.permissions.has("orders.view")) return void res.status(staff ? 403 : 401).end();
      const o = await db.order.findUnique({ where: { id: req.params.id }, include: { items: true, pickupLocation: true } });
      if (!o) return void res.status(404).end();
      const s = await getSetting(db, "store");
      const l = (o.locale === "he" || o.locale === "en" ? o.locale : "ar") as "ar" | "he" | "en";
      const money = (m: number) => esc(formatMoney(m, "ILS", l));
      const lines = o.items.map((i) => `<tr><td>${i.quantity}×</td><td>${esc(pickText(i.name as LocalizedText, l))}${i.variantName ? ` <small>${esc(pickText(i.variantName as LocalizedText, l))}</small>` : ""}<br><small>${esc(i.sku)}</small></td><td>${money(i.totalMinor)}</td></tr>`).join("");
      const where = o.fulfilment === "DELIVERY" && o.address ? esc(formatAddress(o.address as Address)) : esc(pickText(o.pickupLocation?.name as LocalizedText, l));
      const cash = o.paymentMethod === "COD" || o.paymentMethod === "IN_STORE" ? `<p class="cod">${{ ar: "تحصيل عند الاستلام", he: "גבייה במסירה", en: "Collect on delivery" }[l]}: <b>${money(o.totalMinor)}</b></p>` : "";
      res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'");
      res.type("html").send(`<!doctype html><html lang="${l}" dir="${l === "en" ? "ltr" : "rtl"}"><meta charset="utf-8"><title>${esc(o.number)}</title><style>body{font:12pt Arial,sans-serif;margin:12mm;color:#111}h1{font-size:18pt;margin:0}table{width:100%;border-collapse:collapse;margin-top:6mm}td{border-bottom:1px solid #ddd;padding:2mm 1mm;vertical-align:top}small{color:#555}.cod{border:2px solid #111;padding:3mm;font-size:14pt}.gift{border:1px dashed #999;padding:3mm;margin-top:4mm}@media print{button{display:none}}</style><button onclick="print()">Print</button><h1>${esc(pickText(s.name as LocalizedText, l))} · ${esc(o.number)}</h1><p><b>${esc(o.name)}</b> · <span dir="ltr">${esc(o.phone)}</span><br>${where}</p>${o.notes ? `<p><small>${esc(o.notes)}</small></p>` : ""}<table>${lines}</table>${cash}${o.giftWrap ? `<div class="gift">🎁 ${o.giftMessage ? esc(o.giftMessage) : ""}</div>` : ""}</html>`);
    } catch (err) {
      next(err);
    }
  });

  return r;
}
