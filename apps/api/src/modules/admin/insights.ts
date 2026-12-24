import { Router } from "express";
import { z } from "zod";
import { pickText, type LocalizedText } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { route } from "../../lib/http";
import { getSetting } from "../../lib/settings";
import { nextStoreDay, startOfStoreDay, storeDate } from "../../lib/time";
import { metricSeries, metricTop, type Metric } from "../analytics/service";
import { lowStock } from "../inventory/service";

const T = ["Admin: dashboard & reports"];
/** Orders that count as sales: placed and not cancelled or refunded. */
const SOLD = ["CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED"] as const;

function days(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 400; d = storeDate(nextStoreDay(d))) out.push(d);
  return out;
}

export function insightRoutes(svc: Services) {
  const r = Router();
  const db = svc.db;

  const range = z.object({ days: z.coerce.number().int().min(1).max(366).default(30), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() });
  const periodOf = (q: z.infer<typeof range>) => {
    const to = q.to ?? storeDate(svc.now());
    const from = q.from ?? storeDate(new Date(startOfStoreDay(to).getTime() - (q.days - 1) * 86_400_000 + 3 * 3_600_000));
    return { from, to, start: startOfStoreDay(from), end: nextStoreDay(to) };
  };

  async function sales(start: Date, end: Date) {
    const orders = await db.order.findMany({ where: { status: { in: [...SOLD] }, createdAt: { gte: start, lt: end } }, select: { id: true, createdAt: true, totalMinor: true, giftCardMinor: true, discountMinor: true, vatMinor: true, paymentMethod: true, fulfilment: true, customerId: true } });
    const gross = orders.reduce((s, o) => s + o.totalMinor + o.giftCardMinor, 0);
    return { orders, count: orders.length, grossMinor: gross, avgMinor: orders.length ? Math.round(gross / orders.length) : 0, discountMinor: orders.reduce((s, o) => s + o.discountMinor, 0), vatMinor: orders.reduce((s, o) => s + o.vatMinor, 0) };
  }

  route(r, svc, { method: "get", path: "/api/v1/admin/dashboard", summary: "Today at a glance: sales, orders to handle, low stock, 3D health", tags: T, access: "staff", permission: "dashboard.view", query: range }, async ({ req, query }) => {
    const p = periodOf(query);
    const span = p.end.getTime() - p.start.getTime();
    const notes = await getSetting(db, "notifications");
    const [now, before, todo, low, recent] = await Promise.all([
      sales(p.start, p.end),
      sales(new Date(p.start.getTime() - span), p.start),
      db.order.groupBy({ by: ["status"], where: { status: { in: ["PENDING_PAYMENT", "CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"] } }, _count: { _all: true } }),
      lowStock(db, notes.lowStockThreshold, 8),
      db.order.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { id: true, number: true, name: true, status: true, totalMinor: true, giftCardMinor: true, createdAt: true, fulfilment: true, paymentMethod: true } }),
    ]);
    const byDay = new Map(days(p.from, p.to).map((d) => [d, { count: 0, grossMinor: 0 }]));
    for (const o of now.orders) {
      const d = byDay.get(storeDate(o.createdAt));
      if (d) {
        d.count++;
        d.grossMinor += o.totalMinor + o.giftCardMinor;
      }
    }
    const lowNames = await db.productVariant.findMany({ where: { id: { in: low.map((l) => l.id) } }, include: { product: { select: { name: true } } } });
    const change = (a: number, b: number) => (b === 0 ? null : Math.round(((a - b) / b) * 1000) / 10);
    return {
      period: { from: p.from, to: p.to },
      sales: { grossMinor: now.grossMinor, orders: now.count, avgMinor: now.avgMinor, discountMinor: now.discountMinor, change: { gross: change(now.grossMinor, before.grossMinor), orders: change(now.count, before.count) } },
      series: [...byDay].map(([day, v]) => ({ day, ...v })),
      todo: Object.fromEntries(todo.map((t) => [t.status, t._count._all])),
      lowStock: low.map((l) => ({ variantId: l.id, sku: l.sku, stock: l.stock, name: pickText(lowNames.find((v) => v.id === l.id)?.product.name as LocalizedText, req.ctx.locale) })),
      recent,
    };
  });

  route(r, svc, { method: "get", path: "/api/v1/admin/reports", summary: "Sales report: best sellers, categories, payment and delivery mix, funnel, searches, 3D and speed", tags: T, access: "staff", permission: "analytics.view", query: range }, async ({ req, query }) => {
    const p = periodOf(query);
    const l = req.ctx.locale;
    const s = await sales(p.start, p.end);
    const ids = s.orders.map((o) => o.id);
    const items = ids.length ? await db.orderItem.findMany({ where: { orderId: { in: ids } }, select: { productId: true, quantity: true, totalMinor: true, name: true } }) : [];
    const byProduct = new Map<string, { name: string; quantity: number; revenueMinor: number }>();
    for (const i of items) {
      const k = i.productId ?? i.name?.toString() ?? "?";
      const cur = byProduct.get(k) ?? { name: pickText(i.name as LocalizedText, l), quantity: 0, revenueMinor: 0 };
      cur.quantity += i.quantity;
      cur.revenueMinor += i.totalMinor;
      byProduct.set(k, cur);
    }
    const productIds = [...byProduct.keys()];
    const cats = await db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, category: { select: { id: true, name: true } } } });
    const byCategory = new Map<string, { name: string; revenueMinor: number; quantity: number }>();
    for (const [pid, v] of byProduct) {
      const c = cats.find((x) => x.id === pid)?.category;
      const k = c?.id ?? "none";
      const cur = byCategory.get(k) ?? { name: c ? pickText(c.name as LocalizedText, l) : "—", revenueMinor: 0, quantity: 0 };
      cur.revenueMinor += v.revenueMinor;
      cur.quantity += v.quantity;
      byCategory.set(k, cur);
    }
    const mix = <K extends "paymentMethod" | "fulfilment">(key: K) => {
      const m = new Map<string, { count: number; grossMinor: number }>();
      for (const o of s.orders) {
        const cur = m.get(o[key]) ?? { count: 0, grossMinor: 0 };
        cur.count++;
        cur.grossMinor += o.totalMinor + o.giftCardMinor;
        m.set(o[key], cur);
      }
      return [...m].map(([k, v]) => ({ key: k, ...v }));
    };
    const total = async (metric: Metric) => {
      const series = await metricSeries(svc, metric, p.from, p.to);
      let count = 0;
      let sum = 0;
      for (const v of series.values()) {
        count += v.count;
        sum += v.sum;
      }
      return { count, sum, avg: count ? sum / count : null };
    };
    const [views, adds, starts, placed, models, ar, fallback, fps, lcp, cls, inp, quality, scenes, searches, zero] = await Promise.all([
      total("product_view"),
      total("add_to_cart"),
      total("checkout_start"),
      total("order_placed"),
      total("model_open"),
      total("ar_open"),
      total("webgl_fallback"),
      total("fps"),
      total("lcp"),
      total("cls"),
      total("inp"),
      metricTop(svc, "quality", p.from, p.to, 4),
      metricTop(svc, "scene_view", p.from, p.to, 10),
      db.searchLog.groupBy({ by: ["query"], where: { createdAt: { gte: p.start, lt: p.end } }, _count: { _all: true }, orderBy: { _count: { query: "desc" } }, take: 15 }),
      db.searchLog.groupBy({ by: ["query"], where: { createdAt: { gte: p.start, lt: p.end }, results: 0 }, _count: { _all: true }, orderBy: { _count: { query: "desc" } }, take: 15 }),
    ]);
    const customers = new Set(s.orders.map((o) => o.customerId).filter(Boolean));
    const returning = customers.size ? await db.order.groupBy({ by: ["customerId"], where: { customerId: { in: [...customers] as string[] }, status: { in: [...SOLD] }, createdAt: { lt: p.start } } }) : [];
    return {
      period: { from: p.from, to: p.to },
      sales: { grossMinor: s.grossMinor, orders: s.count, avgMinor: s.avgMinor, discountMinor: s.discountMinor, vatMinor: s.vatMinor },
      bestSellers: [...byProduct].map(([id, v]) => ({ productId: id, ...v })).sort((a, b) => b.revenueMinor - a.revenueMinor).slice(0, 15),
      categories: [...byCategory].map(([id, v]) => ({ categoryId: id, ...v })).sort((a, b) => b.revenueMinor - a.revenueMinor),
      payments: mix("paymentMethod"),
      fulfilment: mix("fulfilment"),
      customers: { buyers: customers.size, returning: returning.length },
      funnel: { productViews: views.count, addToCart: adds.count, checkoutStarts: starts.count, orders: placed.count },
      experience: {
        modelOpens: models.count,
        arOpens: ar.count,
        webglFallbacks: fallback.count,
        avgFps: fps.avg === null ? null : Math.round(fps.avg),
        quality,
        scenes,
      },
      // Averages of what visitors' browsers measured (sent without cookies). Targets: LCP < 2500 ms, CLS < 0.1, INP < 200 ms.
      vitals: { lcpMs: lcp.avg === null ? null : Math.round(lcp.avg), cls: cls.avg === null ? null : Math.round(cls.avg) / 1000, inpMs: inp.avg === null ? null : Math.round(inp.avg), samples: lcp.count },
      searches: searches.map((x) => ({ query: x.query, count: x._count._all })),
      searchesWithoutResults: zero.map((x) => ({ query: x.query, count: x._count._all })),
    };
  });

  return r;
}
