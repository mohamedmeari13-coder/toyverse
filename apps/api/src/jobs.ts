import type { Services } from "./lib/context";
import { getSetting } from "./lib/settings";
import { storeDate, storeHour } from "./lib/time";
import { lowStock } from "./modules/inventory/service";
import { flushOutbox, queueMessage } from "./modules/notifications/outbox";
import { expireOrders } from "./modules/orders/service";
import { refreshPayment } from "./modules/payments/service";

/**
 * Background work, run by BullMQ when Redis is configured and by a small in-process runner
 * otherwise. Returns each repeating job with its interval.
 */
export function registerJobs(svc: Services): [string, number][] {
  svc.jobs.register("outbox:flush", async () => {
    await flushOutbox(svc);
  });

  // Orders whose payment time ran out give their toys back (after asking the provider once more).
  svc.jobs.register("orders:expire", async () => {
    await expireOrders(svc, (id) => refreshPayment(svc, id));
  });

  // Morning list of low stock for the owner, once a day at 8:00 store time.
  svc.jobs.register("stock:digest", async () => {
    const notes = await getSetting(svc.db, "notifications");
    if (!notes.lowStockAlerts || !notes.ownerEmail || storeHour(svc.now()) !== 8) return;
    const key = `digest:${storeDate(svc.now())}`;
    const claimed = await svc.db.$executeRaw`INSERT INTO "Counter" ("key", "value") VALUES (${key}, 1) ON CONFLICT ("key") DO NOTHING`;
    if (claimed === 0) return;
    const low = await lowStock(svc.db, notes.lowStockThreshold, 40);
    if (low.length === 0) return;
    await queueMessage(svc.db, { channel: "EMAIL", to: notes.ownerEmail, template: "low_stock", locale: "ar", payload: { items: low.map((l) => `${l.sku}: ${l.stock}`).join("\n"), url: `${svc.env.PUBLIC_WEB_URL}/admin/inventory?filter=low` } });
  });

  svc.jobs.register("cleanup", async () => {
    const now = svc.now();
    const days = (n: number) => new Date(now.getTime() - n * 86_400_000);
    await svc.db.session.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: days(7) } }] } });
    await svc.db.idempotencyRecord.deleteMany({ where: { expiresAt: { lt: now } } });
    await svc.db.passwordReset.deleteMany({ where: { expiresAt: { lt: days(1) } } });
    await svc.db.cart.deleteMany({ where: { customerId: null, updatedAt: { lt: days(60) } } });
    await svc.db.wishlistItem.deleteMany({ where: { customerId: null, createdAt: { lt: days(180) } } });
    await svc.db.outboxMessage.deleteMany({ where: { status: { in: ["SENT", "SKIPPED"] }, createdAt: { lt: days(180) } } });
    await svc.db.searchLog.deleteMany({ where: { createdAt: { lt: days(180) } } });
    await svc.db.importJob.deleteMany({ where: { createdAt: { lt: days(90) } } });
    await svc.db.counter.deleteMany({ where: { key: { startsWith: "digest:" }, NOT: { key: `digest:${storeDate(now)}` } } });
  });

  return [
    ["outbox:flush", 15_000],
    ["orders:expire", 60_000],
    ["stock:digest", 1_800_000],
    ["cleanup", 3_600_000],
  ];
}
