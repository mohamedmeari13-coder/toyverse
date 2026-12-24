"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { OrderStatus } from "@toyverse/shared";
import { date, dateTime, money, phoneText, whatsappLink } from "@/lib/format";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import { useQueryState } from "../toys";
import { Badge, Card, Empty, ErrorBox, Loading, ORDER_TONE, PageHeader, Pager, useData, useSubmit } from "../ui";

interface Row {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  locale: string;
  ordersCount: number;
  spentMinor: number;
  lastOrderAt: string | null;
  marketingOptIn: boolean;
  hasAccount: boolean;
}

export function Customers() {
  const { t, locale, can } = useAdmin();
  const qs = useQueryState();
  const q = useData<{ total: number; pages: number; rows: Row[] }>(`/admin/customers?${qs.query}`);
  const [search, setSearch] = useState(qs.get("q"));
  return (
    <>
      <PageHeader
        title={t("navCustomers")}
        subtitle={q.data ? t("results", { n: q.data.total }) : undefined}
        actions={
          can("customers.export") && (
            <a className="btn btn-ghost btn-sm" href="/api/v1/admin/export/customers?format=xlsx">
              ⬇ {t("exportExcel")}
            </a>
          )
        }
      />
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
          <input className="input" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("customerSearchHint")} />
        </label>
        <label className="field">
          <span>{t("sortBy")}</span>
          <select className="input" value={qs.get("sort") || "recent"} onChange={(e) => qs.set({ sort: e.target.value === "recent" ? null : e.target.value })}>
            <option value="recent">{t("sortRecent")}</option>
            <option value="spent">{t("sortSpent")}</option>
            <option value="orders">{t("sortOrders")}</option>
          </select>
        </label>
        <label className="chip !min-h-12">
          <input type="checkbox" className="sr-only" checked={qs.get("marketing") === "true"} onChange={(e) => qs.set({ marketing: e.target.checked ? "true" : null })} />
          {t("acceptsMarketing")}
        </label>
        <button className="btn btn-ghost">{t("search")}</button>
      </form>
      {q.error && !q.data ? (
        <ErrorBox error={q.error} retry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : q.data.rows.length === 0 ? (
        <Empty>{t("noCustomers")}</Empty>
      ) : (
        <div className={`card overflow-x-auto transition-opacity ${q.loading ? "opacity-60" : ""}`}>
          <table className="atable">
            <thead>
              <tr>
                <th scope="col">{t("name")}</th>
                <th scope="col">{t("contact")}</th>
                <th scope="col" className="text-end">
                  {t("kpiOrders")}
                </th>
                <th scope="col" className="text-end">
                  {t("spent")}
                </th>
                <th scope="col">{t("lastOrder")}</th>
              </tr>
            </thead>
            <tbody>
              {q.data.rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/admin/customers/${c.id}`} className="font-semibold hover:text-primary hover:underline">
                      {c.name}
                    </Link>
                    <span className="mt-0.5 flex gap-1">
                      {c.hasAccount && <Badge tone="info">{t("hasAccount")}</Badge>}
                      {c.marketingOptIn && <Badge tone="good">{t("acceptsMarketing")}</Badge>}
                    </span>
                  </td>
                  <td className="text-sm">
                    {c.phone && <span className="num block">{phoneText(c.phone)}</span>}
                    {c.email && (
                      <span className="block text-muted" dir="ltr">
                        {c.email}
                      </span>
                    )}
                  </td>
                  <td className="num text-end">{c.ordersCount}</td>
                  <td className="num whitespace-nowrap text-end">{money(c.spentMinor, locale)}</td>
                  <td className="whitespace-nowrap text-sm text-muted">{c.lastOrderAt ? date(c.lastOrderAt, locale, "short") : "—"}</td>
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

interface CustomerDetailData extends Row {
  note: string | null;
  tags: string[];
  createdAt: string;
  addresses: { id: string; label: string | null; city: string; street: string; building: string | null; apartment: string | null; notes: string | null; isDefault: boolean }[];
  orders: { id: string; number: string; status: OrderStatus; statusLabel: string; totalMinor: number; createdAt: string; fulfilment: string }[];
  wishlist: { slug: string; name: string }[];
  giftCards: { id: string; last4: string; balanceMinor: number; status: string }[];
  account: { email: string; lastLoginAt: string | null } | null;
}

export function CustomerDetail({ id }: { id: string }) {
  const { t, locale, can } = useAdmin();
  const q = useData<CustomerDetailData>(`/admin/customers/${id}`);
  const [note, setNote] = useState("");
  const [tags, setTags] = useState("");
  const { busy, run } = useSubmit();
  useEffect(() => {
    if (q.data) {
      setNote(q.data.note ?? "");
      setTags(q.data.tags.join(", "));
    }
  }, [q.data]);

  if (q.error && !q.data) return <ErrorBox error={q.error} retry={q.reload} />;
  const c = q.data;
  if (!c) return <Loading />;
  const changed = note !== (c.note ?? "") || tags !== c.tags.join(", ");

  async function save() {
    const ok = await run(() =>
      adminApi(`/admin/customers/${id}`, {
        method: "PATCH",
        body: {
          note: note.trim() || null,
          tags: tags
            .split(/[,،]/)
            .map((x) => x.trim())
            .filter(Boolean),
        },
      }),
    );
    if (ok !== undefined) void q.reload();
  }

  return (
    <>
      <PageHeader
        title={c.name}
        back={{ href: "/admin/customers", label: t("navCustomers") }}
        subtitle={t("customerSince", { date: date(c.createdAt, locale) })}
        actions={
          c.phone && (
            <a className="btn btn-ghost btn-sm" href={whatsappLink(c.phone)} target="_blank" rel="noopener">
              WhatsApp
            </a>
          )
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-sm font-semibold text-muted">{t("kpiOrders")}</p>
          <p className="text-3xl font-bold">{c.ordersCount}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm font-semibold text-muted">{t("spent")}</p>
          <p className="text-3xl font-bold">
            <bdi>{money(c.spentMinor, locale)}</bdi>
          </p>
        </div>
        <div className="card p-5">
          <p className="text-sm font-semibold text-muted">{t("kpiAverage")}</p>
          <p className="text-3xl font-bold">
            <bdi>{money(c.ordersCount ? Math.round(c.spentMinor / c.ordersCount) : 0, locale)}</bdi>
          </p>
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card title={t("navOrders")}>
            {c.orders.length === 0 ? (
              <Empty />
            ) : (
              <table className="atable">
                <tbody>
                  {c.orders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/admin/orders/${o.id}`} className="num whitespace-nowrap font-semibold text-primary underline">
                          {o.number}
                        </Link>
                      </td>
                      <td>
                        <Badge tone={ORDER_TONE[o.status]}>{o.statusLabel}</Badge>
                      </td>
                      <td className="text-sm text-muted">{dateTime(o.createdAt, locale)}</td>
                      <td className="num text-end">{money(o.totalMinor, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
          {c.wishlist.length > 0 && (
            <Card title={t("savedToys")}>
              <ul className="flex flex-wrap gap-2">
                {c.wishlist.map((w) => (
                  <li key={w.slug}>
                    <a className="chip" href={`/${locale}/p/${w.slug}`} target="_blank" rel="noopener">
                      {w.name}
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <div className="space-y-6">
          <Card title={t("contact")}>
            {c.phone && <p className="num">{phoneText(c.phone)}</p>}
            {c.email && <p dir="ltr">{c.email}</p>}
            <p className="mt-2 flex flex-wrap gap-1">
              {c.account ? <Badge tone="info">{t("hasAccount")}</Badge> : <Badge>{t("guestOnly")}</Badge>}
              {c.marketingOptIn ? <Badge tone="good">{t("acceptsMarketing")}</Badge> : <Badge>{t("noMarketing")}</Badge>}
            </p>
            {c.account?.lastLoginAt && <p className="mt-2 text-sm text-muted">{t("lastSignIn", { date: dateTime(c.account.lastLoginAt, locale) })}</p>}
          </Card>
          {c.addresses.length > 0 && (
            <Card title={t("addresses")}>
              <ul className="space-y-2 text-sm">
                {c.addresses.map((a) => (
                  <li key={a.id}>
                    {a.label && <strong>{a.label}: </strong>}
                    {[a.street, a.building, a.apartment && `${t("apt")} ${a.apartment}`, a.city].filter(Boolean).join(", ")}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {c.giftCards.length > 0 && (
            <Card title={t("navGiftCards")}>
              <ul className="space-y-1 text-sm">
                {c.giftCards.map((g) => (
                  <li key={g.id} className="flex justify-between">
                    <span className="num">•••• {g.last4}</span>
                    <span className="num">{money(g.balanceMinor, locale)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title={t("staffNotes")}>
            <fieldset disabled={!can("customers.manage")} className="space-y-3">
              <label className="field">
                <span>{t("notes")}</span>
                <textarea className="input" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
              <label className="field">
                <span>{t("customerTags")}</span>
                <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder={t("customerTagsHint")} />
              </label>
              <button type="button" className="btn btn-primary btn-sm" disabled={!changed || busy} onClick={save}>
                {t("save")}
              </button>
            </fieldset>
          </Card>
        </div>
      </div>
    </>
  );
}
