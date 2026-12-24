import { Router } from "express";
import { z } from "zod";
import { normalizeBarcode, pickText, type LocalizedText } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { audit } from "../../lib/audit";
import { badRequest } from "../../lib/errors";
import { route } from "../../lib/http";
import { getSetting } from "../../lib/settings";
import { lowStock, moveStock, publishStock, StockEffects } from "../inventory/service";

const T = ["Admin: stock"];

/** Stock levels, adjustments, receiving by barcode scan, counts, history and low-stock alerts. */
export function inventoryRoutes(svc: Services) {
  const r = Router();
  const db = svc.db;

  async function names(ids: string[], locale: "ar" | "he" | "en") {
    const rows = await db.productVariant.findMany({ where: { id: { in: [...new Set(ids)] } }, include: { product: { select: { id: true, name: true, slug: true, status: true } } } });
    return new Map(rows.map((v) => [v.id, { variantId: v.id, productId: v.productId, slug: v.product.slug, status: v.product.status, sku: v.sku, barcode: v.barcode, name: pickText(v.product.name as LocalizedText, locale), variant: pickText(v.name as LocalizedText, locale), stock: v.stock, lowStockAt: v.lowStockAt, priceMinor: v.priceMinor }]));
  }

  route(
    r,
    svc,
    { method: "get", path: "/api/v1/admin/inventory", summary: "Stock of every variant (search, low stock, sold out)", tags: T, access: "staff", permission: "inventory.view", query: z.object({ q: z.string().max(100).optional(), filter: z.enum(["low", "out"]).optional(), page: z.coerce.number().int().min(1).max(1000).default(1) }) },
    async ({ req, query }) => {
      const notes = await getSetting(db, "notifications");
      if (query.filter === "low") {
        const rows = await lowStock(db, notes.lowStockThreshold, 300);
        const map = await names(rows.map((x) => x.id), req.ctx.locale);
        return { total: rows.length, pages: 1, threshold: notes.lowStockThreshold, rows: rows.map((x) => map.get(x.id)!) };
      }
      const words = query.q?.trim();
      const code = words ? normalizeBarcode(words) : null;
      const where = {
        isActive: true,
        ...(query.filter === "out" ? { stock: 0 } : {}),
        ...(words ? { OR: [{ sku: { contains: words, mode: "insensitive" as const } }, ...(code ? [{ barcode: code }] : []), { product: { searchDoc: { contains: words.toLowerCase() } } }] } : {}),
      };
      const [total, variants] = await Promise.all([db.productVariant.count({ where }), db.productVariant.findMany({ where, orderBy: [{ stock: "asc" }, { sku: "asc" }], skip: (query.page - 1) * 50, take: 50, select: { id: true } })]);
      const map = await names(variants.map((v) => v.id), req.ctx.locale);
      return { total, pages: Math.ceil(total / 50), threshold: notes.lowStockThreshold, rows: variants.map((v) => map.get(v.id)!) };
    },
  );

  const adjustBody = z.object({
    lines: z
      .array(
        z.union([
          z.object({ variantId: z.string().max(40), delta: z.number().int().min(-100_000).max(100_000).refine((d) => d !== 0, "Enter a change") }),
          z.object({ variantId: z.string().max(40), count: z.number().int().min(0).max(100_000) }),
        ]),
      )
      .min(1)
      .max(500),
    reason: z.enum(["RECEIVED", "ADJUSTED", "DAMAGED", "RETURNED", "COUNTED"]),
    note: z.string().trim().max(300).optional(),
  });

  route(
    r,
    svc,
    { method: "post", path: "/api/v1/admin/inventory/adjust", summary: "Change stock: received, damaged, returned, corrected, or a counted total", tags: T, access: "staff", permission: "inventory.adjust", body: adjustBody },
    async ({ req, body }) => {
      const notes = await getSetting(db, "notifications");
      const effects = new StockEffects();
      const actorId = req.ctx.staff!.id;
      const results = await db.$transaction(
        async (tx) => {
          const out: { variantId: string; stock: number }[] = [];
          // Same order every time, so two people adjusting at once never deadlock.
          for (const line of [...body.lines].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
            let delta: number;
            if ("count" in line) {
              const [row] = await tx.$queryRaw<{ stock: number }[]>`SELECT "stock" FROM "ProductVariant" WHERE "id" = ${line.variantId} FOR UPDATE`;
              if (!row) throw badRequest("bad_variant", "One of the products no longer exists");
              delta = line.count - Number(row.stock);
            } else delta = line.delta;
            if (body.reason === "DAMAGED" && delta > 0) delta = -delta;
            const stock = await moveStock(tx, effects, { variantId: line.variantId, delta, reason: body.reason, note: body.note ?? null, actorId }, notes.lowStockThreshold);
            out.push({ variantId: line.variantId, stock });
          }
          return out;
        },
        { timeout: 30_000 },
      );
      await publishStock(svc, effects);
      await audit(svc, req, { action: "stock.adjust", entity: "ProductVariant", summary: `${body.reason}: ${body.lines.length} line(s)${body.note ? ` — ${body.note}` : ""}` });
      return { results };
    },
  );

  route(
    r,
    svc,
    { method: "post", path: "/api/v1/admin/inventory/scan", summary: "Turn scanned barcodes or SKUs into variants (for receiving a delivery)", tags: T, access: "staff", permission: "inventory.view", body: z.object({ codes: z.array(z.string().trim().min(2).max(60)).min(1).max(500) }) },
    async ({ req, body }) => {
      const counts = new Map<string, number>();
      for (const c of body.codes) counts.set(c, (counts.get(c) ?? 0) + 1);
      const codes = [...counts.keys()];
      const barcodes = codes.map((c) => normalizeBarcode(c)).filter((c): c is string => Boolean(c));
      const found = await db.productVariant.findMany({ where: { OR: [{ barcode: { in: barcodes } }, { sku: { in: codes, mode: "insensitive" } }] }, select: { id: true, sku: true, barcode: true } });
      const map = await names(found.map((v) => v.id), req.ctx.locale);
      const lines: { code: string; quantity: number; variant: ReturnType<typeof map.get> | null }[] = [];
      for (const [code, quantity] of counts) {
        const norm = normalizeBarcode(code);
        const v = found.find((x) => (norm && x.barcode === norm) || x.sku.toLowerCase() === code.toLowerCase());
        lines.push({ code, quantity, variant: v ? map.get(v.id) : null });
      }
      return { lines, unknown: lines.filter((l) => !l.variant).map((l) => l.code) };
    },
  );

  route(
    r,
    svc,
    { method: "get", path: "/api/v1/admin/inventory/history", summary: "Stock movements (who, when, why)", tags: T, access: "staff", permission: "inventory.view", query: z.object({ variantId: z.string().max(40).optional(), reason: z.enum(["RECEIVED", "SALE", "CANCELLED", "RETURNED", "ADJUSTED", "DAMAGED", "IMPORTED", "COUNTED"]).optional(), page: z.coerce.number().int().min(1).max(1000).default(1) }) },
    async ({ req, query }) => {
      const where = { variantId: query.variantId, reason: query.reason };
      const [total, rows] = await Promise.all([db.stockMovement.count({ where }), db.stockMovement.findMany({ where, orderBy: { createdAt: "desc" }, skip: (query.page - 1) * 50, take: 50 })]);
      const map = await names(rows.map((x) => x.variantId), req.ctx.locale);
      const actors = await db.user.findMany({ where: { id: { in: [...new Set(rows.map((x) => x.actorId).filter((x): x is string => Boolean(x)))] } }, select: { id: true, name: true } });
      const orders = await db.order.findMany({ where: { id: { in: [...new Set(rows.map((x) => x.orderId).filter((x): x is string => Boolean(x)))] } }, select: { id: true, number: true } });
      return {
        total,
        pages: Math.ceil(total / 50),
        rows: rows.map((x) => ({ ...x, variant: map.get(x.variantId) ?? null, actor: actors.find((a) => a.id === x.actorId)?.name ?? null, orderNumber: orders.find((o) => o.id === x.orderId)?.number ?? null })),
      };
    },
  );

  return r;
}
