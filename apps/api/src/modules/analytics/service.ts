import type { Services } from "../../lib/context";
import { storeDate } from "../../lib/time";

/**
 * Cookie-free counters: one row per day, metric and subject (a product, a quality level, a
 * scene). Nothing about the visitor is stored, so no consent banner is needed for these.
 */
export const METRICS = [
  "product_view",
  "model_open",
  "ar_open",
  "add_to_cart",
  "checkout_start",
  "order_placed",
  "search",
  "gift_finder",
  "quality",
  "webgl_fallback",
  "scene_view",
  "playground",
  "fps",
  "lcp",
  "cls",
  "inp",
  "page_view",
] as const;
export type Metric = (typeof METRICS)[number];

export async function bumpMetric(svc: Services, metric: Metric, dim = "", count = 1, sum = 0) {
  const day = storeDate(svc.now());
  try {
    await svc.db.$executeRaw`
      INSERT INTO "AnalyticsDay" ("day", "metric", "dim", "count", "sum") VALUES (${day}::date, ${metric}, ${dim.slice(0, 80)}, ${count}, ${Math.round(sum)})
      ON CONFLICT ("day", "metric", "dim") DO UPDATE SET "count" = "AnalyticsDay"."count" + ${count}, "sum" = "AnalyticsDay"."sum" + ${Math.round(sum)}`;
  } catch (err) {
    svc.logger.debug({ err }, "metric not recorded");
  }
}

/** Totals per day for a metric between two store dates (inclusive). */
export async function metricSeries(svc: Services, metric: Metric, from: string, to: string, dim?: string) {
  const rows = await svc.db.analyticsDay.findMany({
    where: { metric, day: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) }, ...(dim !== undefined ? { dim } : {}) },
    orderBy: { day: "asc" },
  });
  const byDay = new Map<string, { count: number; sum: number }>();
  for (const r of rows) {
    const d = r.day.toISOString().slice(0, 10);
    const cur = byDay.get(d) ?? { count: 0, sum: 0 };
    byDay.set(d, { count: cur.count + r.count, sum: cur.sum + r.sum });
  }
  return byDay;
}

/** Top subjects of a metric over a period (e.g. most viewed products). */
export async function metricTop(svc: Services, metric: Metric, from: string, to: string, take = 10) {
  const rows = await svc.db.analyticsDay.groupBy({
    by: ["dim"],
    where: { metric, day: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) } },
    _sum: { count: true, sum: true },
    orderBy: { _sum: { count: "desc" } },
    take,
  });
  return rows.map((r) => ({ dim: r.dim, count: r._sum.count ?? 0, sum: r._sum.sum ?? 0 }));
}
