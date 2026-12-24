"use client";

import { useState } from "react";
import Link from "next/link";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_METHODS, pickText, type OrderStatus } from "@toyverse/shared";
import { dateTime, money, phoneText } from "@/lib/format";
import { useAdmin } from "../context";
import { useQueryState } from "../toys";
import { Badge, Empty, ErrorBox, Loading, ORDER_TONE, PageHeader, Pager, useData } from "../ui";

interface Row {
  id: string;
  number: string;
  status: OrderStatus;
  channel: string;
  name: string;
  phone: string;
  fulfilment: "DELIVERY" | "PICKUP";
  paymentMethod: string;
  paymentLabel: string;
  statusLabel: string;
  totalMinor: number;
  giftCardMinor: number;
  createdAt: string;
  paidAt: string | null;
  expiresAt: string | null;
  zone: string | null;
  _count: { items: number };
}

export function Orders() {
  const { t, locale } = useAdmin();
  const qs = useQueryState();
  const q = useData<{ total: number; pages: number; rows: Row[]; counts: Partial<Record<OrderStatus, number>> }>(`/admin/orders?${qs.query}`);
  const [search, setSearch] = useState(qs.get("q"));
  const status = qs.get("status");
  const counts = q.data?.counts ?? {};
  const all = Object.values(counts).reduce((s, n) => s + (n ?? 0), 0);

  return (
    <>
      <PageHeader
        title={t("navOrders")}
        subtitle={q.data ? t("results", { n: q.data.total }) : undefined}
        actions={
          <a className="btn btn-ghost btn-sm" href={`/api/v1/admin/export/orders?format=xlsx`}>
            ⬇ {t("exportExcel")}
          </a>
        }
      />
      <nav className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto pb-1" aria-label={t("status")}>
        <button type="button" aria-pressed={!status} onClick={() => qs.set({ status: null })} className={`chip shrink-0 ${!status ? "!bg-primary !text-primary-ink" : ""}`}>
          {t("all")} <span className={`num ${status ? "opacity-70" : ""}`}>{all}</span>
        </button>
        {ORDER_STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={status === s} onClick={() => qs.set({ status: s })} className={`chip shrink-0 ${status === s ? "!bg-primary !text-primary-ink" : ""}`}>
            {pickText(ORDER_STATUS_LABELS[s], locale)} <span className={`num ${status === s ? "" : "opacity-70"}`}>{counts[s] ?? 0}</span>
          </button>
        ))}
      </nav>
      <form
        className="mb-4 flex flex-wrap items-end gap-3"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          qs.set({ q: search.trim() });
        }}
      >
        <label className="field min-w-[14rem] flex-1">
          <span>{t("search")}</span>
          <input className="input" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("orderSearchHint")} />
        </label>
        <label className="field">
          <span>{t("fulfilment")}</span>
          <select className="input" value={qs.get("fulfilment")} onChange={(e) => qs.set({ fulfilment: e.target.value })}>
            <option value="">{t("all")}</option>
            <option value="DELIVERY">{t("delivery")}</option>
            <option value="PICKUP">{t("pickup")}</option>
          </select>
        </label>
        <label className="field">
          <span>{t("payment")}</span>
          <select className="input" value={qs.get("paymentMethod")} onChange={(e) => qs.set({ paymentMethod: e.target.value })}>
            <option value="">{t("all")}</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {pickText(PAYMENT_METHOD_LABELS[m], locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t("from")}</span>
          <input className="input" type="date" value={qs.get("from")} onChange={(e) => qs.set({ from: e.target.value })} />
        </label>
        <label className="field">
          <span>{t("to")}</span>
          <input className="input" type="date" value={qs.get("to")} onChange={(e) => qs.set({ to: e.target.value })} />
        </label>
        <button className="btn btn-ghost">{t("search")}</button>
      </form>

      {q.error && !q.data ? (
        <ErrorBox error={q.error} retry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : q.data.rows.length === 0 ? (
        <Empty>{t("noOrders")}</Empty>
      ) : (
        <div className={`card overflow-x-auto transition-opacity ${q.loading ? "opacity-60" : ""}`}>
          <table className="atable">
            <thead>
              <tr>
                <th scope="col">{t("orderNo")}</th>
                <th scope="col">{t("customer")}</th>
                <th scope="col">{t("status")}</th>
                <th scope="col">{t("payment")}</th>
                <th scope="col">{t("fulfilment")}</th>
                <th scope="col">{t("date")}</th>
                <th scope="col" className="text-end">
                  {t("total")}
                </th>
              </tr>
            </thead>
            <tbody>
              {q.data.rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/admin/orders/${o.id}`} className="num whitespace-nowrap font-semibold text-primary underline">
                      {o.number}
                    </Link>
                    <span className="block text-xs text-muted">{t("nItems", { n: o._count.items })}</span>
                  </td>
                  <td>
                    <span className="block max-w-[12rem] truncate font-semibold">{o.name}</span>
                    <span className="num text-xs text-muted">{phoneText(o.phone)}</span>
                  </td>
                  <td>
                    <Badge tone={ORDER_TONE[o.status]}>{o.statusLabel}</Badge>
                    {o.status === "PENDING_PAYMENT" && o.expiresAt && <span className="block text-xs text-muted">{t("holdUntil", { time: dateTime(o.expiresAt, locale) })}</span>}
                  </td>
                  <td className="text-sm">
                    {o.paymentLabel}
                    {o.paidAt && <span className="block text-xs text-[#15803d]">{t("paid")}</span>}
                  </td>
                  <td className="text-sm">
                    {o.fulfilment === "PICKUP" ? t("pickup") : t("delivery")}
                    {o.zone && <span className="block text-xs text-muted">{o.zone}</span>}
                  </td>
                  <td className="whitespace-nowrap text-sm text-muted">{dateTime(o.createdAt, locale)}</td>
                  <td className="num whitespace-nowrap text-end font-semibold">{money(o.totalMinor + o.giftCardMinor, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {q.data && <Pager page={Number(qs.get("page")) || 1} pages={q.data.pages} onPage={(p) => qs.set({ page: p })} />}
    </>
  );
}
