"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { intlLocale, ORDER_STATUS_LABELS, pickText, type OrderStatus } from "@toyverse/shared";
import { dateTime, money } from "@/lib/format";
import { useAdmin } from "../context";
import { ColumnChart } from "../charts";
import { firstAllowed } from "../nav";
import { Badge, Card, Empty, ErrorBox, Loading, ORDER_TONE, PageHeader, useData } from "../ui";

interface Dash {
  period: { from: string; to: string };
  sales: { grossMinor: number; orders: number; avgMinor: number; discountMinor: number; change: { gross: number | null; orders: number | null } };
  series: { day: string; count: number; grossMinor: number }[];
  todo: Partial<Record<OrderStatus, number>>;
  lowStock: { variantId: string; sku: string; stock: number; name: string }[];
  recent: { id: string; number: string; name: string; status: OrderStatus; totalMinor: number; giftCardMinor: number; createdAt: string; fulfilment: string; paymentMethod: string }[];
}

const PERIODS = [
  { days: 1, key: "periodToday" },
  { days: 7, key: "period7" },
  { days: 30, key: "period30" },
  { days: 90, key: "period90" },
] as const;

/** Statuses that need someone in the shop to act. */
const TODO: OrderStatus[] = ["CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "PENDING_PAYMENT"];

export function Dashboard() {
  const { t, locale, staff, can, canAny } = useAdmin();
  const router = useRouter();
  const [days, setDays] = useState(7);
  const allowed = can("dashboard.view");
  const q = useData<Dash>(allowed ? `/admin/dashboard?days=${days}` : null);
  const setup = useData<{ onboarding: { done: boolean } }>(can("settings.manage") ? "/admin/settings" : null);

  useEffect(() => {
    if (!allowed) {
      const to = firstAllowed(canAny);
      if (to && to !== "/admin") router.replace(to);
    }
  }, [allowed, canAny, router]);

  if (!allowed) return <ErrorBox error={null} />;
  const d = q.data;
  const dayMonth = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "numeric" });
  const pct = (v: number | null) => (v === null ? null : `${v > 0 ? "+" : ""}${new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 }).format(v)}%`);

  return (
    <>
      <PageHeader
        title={t("hello", { name: staff?.name ?? "" })}
        actions={
          <div className="flex gap-1 rounded-full bg-surface p-1 shadow-[inset_0_0_0_1.5px_var(--c-line)]" role="group" aria-label={t("date")}>
            {PERIODS.map((p) => (
              <button key={p.days} type="button" aria-pressed={days === p.days} onClick={() => setDays(p.days)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${days === p.days ? "bg-primary text-primary-ink" : "text-muted hover:text-ink"}`}>
                {t(p.key)}
              </button>
            ))}
          </div>
        }
      />

      {setup.data && !setup.data.onboarding.done && (
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5 ring-2 ring-pop">
          <div>
            <h2 className="text-lg font-bold">{t("welcomeCard")}</h2>
            <p className="text-muted">{t("welcomeCardText")}</p>
          </div>
          <Link href="/admin/welcome" className="btn btn-primary btn-sm">
            {t("welcomeCardGo")}
          </Link>
        </div>
      )}

      {q.error && !d ? (
        <ErrorBox error={q.error} retry={q.reload} />
      ) : !d ? (
        <Loading />
      ) : (
        <div className={`space-y-6 transition-opacity ${q.loading ? "opacity-60" : ""}`}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label={t("kpiSales")} value={money(d.sales.grossMinor, locale)} change={pct(d.sales.change.gross)} t={t} />
            <Kpi label={t("kpiOrders")} value={new Intl.NumberFormat(intlLocale(locale)).format(d.sales.orders)} change={pct(d.sales.change.orders)} t={t} />
            <Kpi label={t("kpiAverage")} value={money(d.sales.avgMinor, locale)} />
            <Kpi label={t("kpiDiscounts")} value={money(d.sales.discountMinor, locale)} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <Card title={t("salesByDay")}>
              {d.series.some((s) => s.grossMinor > 0) ? (
                <ColumnChart
                  title={t("salesChartLabel")}
                  data={d.series.map((s) => ({ key: s.day, label: dayMonth.format(new Date(`${s.day}T12:00:00`)), value: s.grossMinor }))}
                  format={(v) => money(Math.round(v), locale)}
                />
              ) : (
                <Empty>{t("noSalesYet")}</Empty>
              )}
            </Card>
            <Card title={t("toDo")}>
              {TODO.some((s) => d.todo[s]) ? (
                <ul className="space-y-2">
                  {TODO.filter((s) => d.todo[s]).map((s) => (
                    <li key={s}>
                      <Link href={`/admin/orders?status=${s}`} className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3 font-semibold hover:ring-2 hover:ring-primary">
                        <span>{pickText(ORDER_STATUS_LABELS[s], locale)}</span>
                        <span className="num rounded-full bg-surface px-2.5 py-0.5 text-sm">{d.todo[s]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">{t("toDoEmpty")}</p>
              )}
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <Card
              title={t("recentOrders")}
              actions={
                <Link href="/admin/orders" className="text-sm font-semibold text-primary underline">
                  {t("seeAll")}
                </Link>
              }
            >
              {d.recent.length ? (
                <div className="-mx-2 overflow-x-auto">
                  <table className="atable">
                    <thead>
                      <tr>
                        <th scope="col">{t("orderNo")}</th>
                        <th scope="col">{t("customer")}</th>
                        <th scope="col">{t("status")}</th>
                        <th scope="col">{t("date")}</th>
                        <th scope="col" className="text-end">
                          {t("total")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.recent.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <Link href={`/admin/orders/${o.id}`} className="num whitespace-nowrap font-semibold text-primary underline">
                              {o.number}
                            </Link>
                          </td>
                          <td className="max-w-[12rem] truncate">{o.name}</td>
                          <td>
                            <Badge tone={ORDER_TONE[o.status]}>{pickText(ORDER_STATUS_LABELS[o.status], locale)}</Badge>
                          </td>
                          <td className="whitespace-nowrap text-muted">{dateTime(o.createdAt, locale)}</td>
                          <td className="num whitespace-nowrap text-end">{money(o.totalMinor + o.giftCardMinor, locale)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty />
              )}
            </Card>
            <Card
              title={t("lowStock")}
              actions={
                can("inventory.view") ? (
                  <Link href="/admin/inventory?filter=low" className="text-sm font-semibold text-primary underline">
                    {t("seeAll")}
                  </Link>
                ) : undefined
              }
            >
              {d.lowStock.length ? (
                <ul className="divide-y divide-line">
                  {d.lowStock.map((v) => (
                    <li key={v.variantId} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{v.name}</span>
                        <span className="num text-xs text-muted">{v.sku}</span>
                      </span>
                      <Badge tone={v.stock === 0 ? "bad" : "warn"}>{v.stock === 0 ? t("soldOut") : t("left", { n: v.stock })}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">{t("lowStockEmpty")}</p>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

export function Kpi({ label, value, change, t }: { label: string; value: string; change?: string | null; t?: ReturnType<typeof useAdmin>["t"] }) {
  return (
    <div className="card p-5">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="mt-1 text-3xl font-bold">
        <bdi>{value}</bdi>
      </p>
      {change && t && (
        <p className={`mt-1 text-sm font-semibold ${change.startsWith("+") ? "text-[#15803d]" : change.startsWith("-") ? "text-accent" : "text-muted"}`}>
          {t("vsBefore", { change: change.startsWith("-") ? `▼ ${change}` : change.startsWith("+") ? `▲ ${change}` : change })}
        </p>
      )}
    </div>
  );
}
