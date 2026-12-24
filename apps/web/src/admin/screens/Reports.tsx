"use client";

import { useState } from "react";
import { PAYMENT_METHOD_LABELS, intlLocale, pickText, type PaymentMethod } from "@toyverse/shared";
import { money } from "@/lib/format";
import { BarList, ColumnChart } from "../charts";
import { useAdmin } from "../context";
import type { AdminKey } from "../i18n";
import { Card, Empty, ErrorBox, Loading, PageHeader, useData } from "../ui";
import { Kpi } from "./Dashboard";

interface Report {
  period: { from: string; to: string };
  sales: { grossMinor: number; orders: number; avgMinor: number; discountMinor: number; vatMinor: number };
  bestSellers: { productId: string; name: string; quantity: number; revenueMinor: number }[];
  categories: { categoryId: string; name: string; quantity: number; revenueMinor: number }[];
  payments: { key: string; count: number; grossMinor: number }[];
  fulfilment: { key: string; count: number; grossMinor: number }[];
  customers: { buyers: number; returning: number };
  funnel: { productViews: number; addToCart: number; checkoutStarts: number; orders: number };
  experience: { modelOpens: number; arOpens: number; webglFallbacks: number; avgFps: number | null; quality: { dim: string; count: number }[]; scenes: { dim: string; count: number }[] };
  vitals: { lcpMs: number | null; cls: number | null; inpMs: number | null; samples: number };
  searches: { query: string; count: number }[];
  searchesWithoutResults: { query: string; count: number }[];
}

const PERIODS = [7, 30, 90, 365] as const;

export function Reports() {
  const { t, locale, can } = useAdmin();
  const [days, setDays] = useState(30);
  const q = useData<Report>(`/admin/reports?days=${days}`);
  const dash = useData<{ series: { day: string; count: number; grossMinor: number }[] }>(can("dashboard.view") ? `/admin/dashboard?days=${days}` : null);
  const nf = new Intl.NumberFormat(intlLocale(locale));
  const pf = new Intl.NumberFormat(intlLocale(locale), { style: "percent", maximumFractionDigits: 1 });
  const dayMonth = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "numeric" });
  const month = new Intl.DateTimeFormat(intlLocale(locale), { month: "short" });
  const fmtMoney = (v: number) => money(Math.round(v), locale);
  const r = q.data;

  /** Long periods are summed by week (90 days) or month (a year) so each bar stays readable. */
  const bars = (() => {
    const s = dash.data?.series ?? [];
    if (days <= 31) return s.map((x) => ({ key: x.day, label: dayMonth.format(new Date(`${x.day}T12:00:00`)), value: x.grossMinor }));
    const groups = new Map<string, { label: string; value: number }>();
    s.forEach((x, i) => {
      const d = new Date(`${x.day}T12:00:00`);
      const key = days > 120 ? x.day.slice(0, 7) : `w${Math.floor(i / 7)}`;
      const g = groups.get(key) ?? { label: days > 120 ? month.format(d) : dayMonth.format(d), value: 0 };
      g.value += x.grossMinor;
      groups.set(key, g);
    });
    return [...groups].map(([key, g]) => ({ key, ...g }));
  })();

  return (
    <>
      <PageHeader
        title={t("navReports")}
        subtitle={r ? `${r.period.from} – ${r.period.to}` : undefined}
        actions={
          <div className="flex gap-1 rounded-full bg-surface p-1 shadow-[inset_0_0_0_1.5px_var(--c-line)]" role="group" aria-label={t("date")}>
            {PERIODS.map((p) => (
              <button key={p} type="button" aria-pressed={days === p} onClick={() => setDays(p)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${days === p ? "bg-primary text-primary-ink" : "text-muted hover:text-ink"}`}>
                {p === 365 ? t("periodYear") : t("periodNDays", { n: p })}
              </button>
            ))}
          </div>
        }
      />
      {q.error && !r ? (
        <ErrorBox error={q.error} retry={q.reload} />
      ) : !r ? (
        <Loading />
      ) : (
        <div className={`space-y-6 transition-opacity ${q.loading ? "opacity-60" : ""}`}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label={t("kpiSales")} value={money(r.sales.grossMinor, locale)} />
            <Kpi label={t("kpiOrders")} value={nf.format(r.sales.orders)} />
            <Kpi label={t("kpiAverage")} value={money(r.sales.avgMinor, locale)} />
            <Kpi label={t("vatInSales")} value={money(r.sales.vatMinor, locale)} />
          </div>

          {dash.data && (
            <Card title={days > 120 ? t("salesByMonth") : days > 31 ? t("salesByWeek") : t("salesByDay")}>
              {bars.some((b) => b.value > 0) ? <ColumnChart title={t("salesChartLabel")} data={bars} format={fmtMoney} labelEvery={bars.length > 16 ? Math.ceil(bars.length / 10) : 1} /> : <Empty>{t("noSalesYet")}</Empty>}
            </Card>
          )}

          <div className="grid gap-6 xl:grid-cols-2">
            <Card title={t("bestSellers")}>
              {r.bestSellers.length ? <BarList rows={r.bestSellers.slice(0, 10).map((b) => ({ key: b.productId, label: b.name, value: b.revenueMinor, sub: t("nSold", { n: b.quantity }) }))} format={fmtMoney} /> : <Empty>{t("noSalesYet")}</Empty>}
            </Card>
            <Card title={t("byCategory")}>
              {r.categories.length ? <BarList rows={r.categories.map((c) => ({ key: c.categoryId, label: c.name, value: c.revenueMinor, sub: t("nSold", { n: c.quantity }) }))} format={fmtMoney} /> : <Empty>{t("noSalesYet")}</Empty>}
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Card title={t("howTheyPaid")}>
              {r.payments.length ? <BarList rows={r.payments.map((p) => ({ key: p.key, label: PAYMENT_METHOD_LABELS[p.key as PaymentMethod] ? pickText(PAYMENT_METHOD_LABELS[p.key as PaymentMethod], locale) : p.key, value: p.count, sub: money(p.grossMinor, locale) }))} format={(v) => t("nOrders", { n: v })} /> : <Empty />}
            </Card>
            <Card title={t("deliveryOrPickup")}>
              {r.fulfilment.length ? <BarList rows={r.fulfilment.map((p) => ({ key: p.key, label: p.key === "PICKUP" ? t("pickup") : t("delivery"), value: p.count, sub: money(p.grossMinor, locale) }))} format={(v) => t("nOrders", { n: v })} /> : <Empty />}
            </Card>
            <Card title={t("buyers")}>
              <p className="text-3xl font-bold">{nf.format(r.customers.buyers)}</p>
              <p className="mt-1 text-sm text-muted">{t("returningN", { n: nf.format(r.customers.returning), pct: r.customers.buyers ? pf.format(r.customers.returning / r.customers.buyers) : "—" })}</p>
            </Card>
          </div>

          <Card title={t("funnel")}>
            <p className="-mt-2 mb-4 text-sm text-muted">{t("funnelHint")}</p>
            {r.funnel.productViews ? (
              <BarList
                rows={(["productViews", "addToCart", "checkoutStarts", "orders"] as const).map((k, i, arr) => {
                  const prev = i ? r.funnel[arr[i - 1]!] : 0;
                  return { key: k, label: t(`funnel_${k}` as AdminKey), value: r.funnel[k], sub: i && prev && r.funnel[k] <= prev ? t("ofPrevious", { pct: pf.format(r.funnel[k] / prev) }) : undefined };
                })}
                format={(v) => nf.format(v)}
              />
            ) : (
              <Empty>{t("noVisitsYet")}</Empty>
            )}
          </Card>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card title={t("threeDUse")}>
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat label={t("modelOpens")} value={nf.format(r.experience.modelOpens)} />
                <Stat label={t("arOpens")} value={nf.format(r.experience.arOpens)} />
                <Stat label={t("noWebgl")} value={nf.format(r.experience.webglFallbacks)} />
                <Stat label={t("avgFps")} value={r.experience.avgFps === null ? "—" : nf.format(r.experience.avgFps)} />
              </dl>
              {r.experience.quality.length > 0 && (
                <div className="mt-5">
                  <p className="mb-2 text-sm font-semibold">{t("qualityGiven")}</p>
                  <BarList rows={r.experience.quality.map((x) => ({ key: x.dim, label: t(`quality_${x.dim}` as AdminKey) || x.dim, value: x.count }))} format={(v) => nf.format(v)} />
                </div>
              )}
            </Card>
            <Card title={t("pageSpeed")}>
              <p className="-mt-2 mb-4 text-sm text-muted">{r.vitals.samples ? t("pageSpeedHint", { n: nf.format(r.vitals.samples) }) : t("noVisitsYet")}</p>
              <dl className="grid gap-3 sm:grid-cols-3">
                <Vital label={t("vitalLcp")} value={r.vitals.lcpMs} target={2500} unit="ms" t={t} />
                <Vital label={t("vitalCls")} value={r.vitals.cls} target={0.1} t={t} />
                <Vital label={t("vitalInp")} value={r.vitals.inpMs} target={200} unit="ms" t={t} />
              </dl>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card title={t("topSearches")}>
              {r.searches.length ? <BarList rows={r.searches.map((s) => ({ key: s.query, label: s.query, value: s.count }))} format={(v) => nf.format(v)} /> : <Empty />}
            </Card>
            <Card title={t("searchesNoResults")}>
              <p className="-mt-2 mb-4 text-sm text-muted">{t("searchesNoResultsHint")}</p>
              {r.searchesWithoutResults.length ? <BarList rows={r.searchesWithoutResults.map((s) => ({ key: s.query, label: s.query, value: s.count }))} format={(v) => nf.format(v)} /> : <Empty />}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-2xl font-bold">{value}</dd>
    </div>
  );
}

function Vital({ label, value, target, unit, t }: { label: string; value: number | null; target: number; unit?: string; t: ReturnType<typeof useAdmin>["t"] }) {
  const good = value !== null && value <= target;
  return (
    <div className="rounded-xl border border-line p-3">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="mt-1 text-2xl font-bold" dir="ltr">
        {value === null ? "—" : `${value}${unit ? ` ${unit}` : ""}`}
      </dd>
      <dd className={`mt-1 text-xs font-semibold ${value === null ? "text-muted" : good ? "text-[#15803d]" : "text-accent"}`}>
        {value === null ? t("notMeasured") : good ? `✓ ${t("withinTarget", { n: `${target}${unit ? ` ${unit}` : ""}` })}` : `✕ ${t("overTarget", { n: `${target}${unit ? ` ${unit}` : ""}` })}`}
      </dd>
    </div>
  );
}
