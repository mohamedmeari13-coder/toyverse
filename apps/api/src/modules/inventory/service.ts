import type { Services } from "../../lib/context";
import { Prisma, type Db, type Tx } from "../../lib/db";
import { conflict } from "../../lib/errors";
import { getSetting } from "../../lib/settings";
import { queueMessage } from "../notifications/outbox";
import type { MovementReason } from "../../generated/prisma/enums";

/**
 * Stock lives on each variant as one number: what can still be sold. An order takes its units when
 * it is placed (inside the order's transaction) and gives them back if it is cancelled or its
 * payment time runs out. Every change is a conditional UPDATE, so two shoppers can never both buy
 * the last unit, and a CHECK constraint in the database refuses negative stock whatever happens.
 */
export class StockEffects {
  changed = new Set<string>();
  low: { variantId: string; sku: string; stock: number }[] = [];
}

export interface Move {
  variantId: string;
  delta: number;
  reason: MovementReason;
  orderId?: string | null;
  note?: string | null;
  actorId?: string | null;
}

export async function moveStock(tx: Tx, effects: StockEffects, m: Move, lowDefault: number): Promise<number> {
  if (m.delta === 0) {
    const v = await tx.productVariant.findUniqueOrThrow({ where: { id: m.variantId }, select: { stock: true } });
    return v.stock;
  }
  const rows = await tx.$queryRaw<{ stock: number; sku: string; lowStockAt: number | null }[]>`
    UPDATE "ProductVariant" SET "stock" = "stock" + ${m.delta}, "updatedAt" = now()
    WHERE "id" = ${m.variantId} AND "stock" + ${m.delta} >= 0
    RETURNING "stock", "sku", "lowStockAt"`;
  const row = rows[0];
  if (!row) {
    const v = await tx.productVariant.findUnique({ where: { id: m.variantId }, select: { stock: true, sku: true } });
    throw conflict("out_of_stock", "Not enough stock", { variantId: m.variantId, sku: v?.sku, available: v?.stock ?? 0 });
  }
  const balance = Number(row.stock);
  await tx.stockMovement.create({
    data: { variantId: m.variantId, delta: m.delta, balanceAfter: balance, reason: m.reason, orderId: m.orderId ?? null, note: m.note?.slice(0, 300) ?? null, actorId: m.actorId ?? null },
  });
  effects.changed.add(m.variantId);
  const threshold = row.lowStockAt ?? lowDefault;
  if (m.delta < 0 && balance <= threshold && balance - m.delta > threshold) effects.low.push({ variantId: m.variantId, sku: row.sku, stock: balance });
  return balance;
}

/** Takes the units of an order, in a fixed order (by variant id) so concurrent orders never deadlock. */
export async function takeForOrder(tx: Tx, effects: StockEffects, orderId: string, lines: { variantId: string; quantity: number }[], lowDefault: number) {
  const merged = new Map<string, number>();
  for (const l of lines) merged.set(l.variantId, (merged.get(l.variantId) ?? 0) + l.quantity);
  for (const [variantId, quantity] of [...merged].sort((a, b) => a[0].localeCompare(b[0]))) {
    await moveStock(tx, effects, { variantId, delta: -quantity, reason: "SALE", orderId }, lowDefault);
  }
}

/** Gives back whatever an order still holds. Safe to call twice: it returns only what is still out. */
export async function releaseOrder(tx: Tx, effects: StockEffects, orderId: string, reason: MovementReason = "CANCELLED", actorId?: string | null) {
  const moves = await tx.stockMovement.groupBy({ by: ["variantId"], where: { orderId }, _sum: { delta: true } });
  for (const m of moves.sort((a, b) => a.variantId.localeCompare(b.variantId))) {
    const out = -(m._sum.delta ?? 0);
    if (out > 0) await moveStock(tx, effects, { variantId: m.variantId, delta: out, reason, orderId, actorId }, 0);
  }
}

/** After the transaction: live updates for the admin and one alert per variant that ran low. */
export async function publishStock(svc: Services, effects: StockEffects) {
  if (effects.changed.size > 0) {
    await refreshInStock(svc.db, [...effects.changed]);
    svc.events.publish({ type: "stock.changed", variantIds: [...effects.changed] });
  }
  if (effects.low.length === 0) return;
  for (const l of effects.low) svc.events.publish({ type: "stock.low", ...l });
  const notes = await getSetting(svc.db, "notifications");
  if (!notes.lowStockAlerts || !notes.ownerEmail) return;
  await queueMessage(svc.db, {
    channel: "EMAIL",
    to: notes.ownerEmail,
    template: "low_stock",
    locale: "ar",
    payload: { items: effects.low.map((l) => `${l.sku}: ${l.stock}`).join("\n"), url: `${svc.env.PUBLIC_WEB_URL}/admin/inventory?low=1` },
  });
}

/** Keeps each product's "in stock" flag (used by listings and filters) in step with its variants. */
export async function refreshInStock(db: Db | Tx, variantIds: string[]) {
  if (variantIds.length === 0) return;
  await db.$executeRaw`
    UPDATE "Product" p SET "inStock" = EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = p."id" AND v."isActive" AND v."stock" > 0)
    WHERE p."id" IN (SELECT DISTINCT "productId" FROM "ProductVariant" WHERE "id" IN (${Prisma.join(variantIds)}))`;
}

/** Variants at or below their low-stock level, emptiest first. */
export async function lowStock(db: Db, lowDefault: number, take = 50) {
  return db.$queryRaw<{ id: string; sku: string; stock: number; productId: string; lowStockAt: number | null }[]>`
    SELECT v."id", v."sku", v."stock", v."productId", v."lowStockAt"
    FROM "ProductVariant" v JOIN "Product" p ON p."id" = v."productId"
    WHERE v."isActive" AND p."status" = 'ACTIVE' AND v."stock" <= COALESCE(v."lowStockAt", ${lowDefault})
    ORDER BY v."stock" ASC, v."sku" ASC
    LIMIT ${take}`;
}
