"use client";

import { useState } from "react";
import Link from "next/link";
import { pickText, type LocalizedText } from "@toyverse/shared";
import { money } from "@/lib/format";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import { posterOf, useQueryState, useToyLibrary } from "../toys";
import { Badge, Empty, ErrorBox, Loading, PageHeader, Pager, useData, useSubmit } from "../ui";

interface Row {
  id: string;
  slug: string;
  name: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  category: string | null;
  priceMinor: number;
  stock: number;
  low: boolean;
  variants: number;
  toy: string | null;
  hasUpload: boolean;
  image: { url: string; alt: string } | null;
  salesCount: number;
  updatedAt: string;
}
interface Category {
  id: string;
  name: LocalizedText;
}

export const STATUS_TONE = { ACTIVE: "good", DRAFT: "warn", ARCHIVED: "neutral" } as const;
export const STATUS_KEY = { ACTIVE: "stActive", DRAFT: "stDraft", ARCHIVED: "stArchived" } as const;

export function Products() {
  const { t, locale, can } = useAdmin();
  const qs = useQueryState();
  const toys = useToyLibrary();
  const q = useData<{ total: number; pages: number; rows: Row[] }>(`/admin/products?${qs.query}`);
  const cats = useData<Category[]>("/admin/categories");
  const [picked, setPicked] = useState<string[]>([]);
  const { busy, run } = useSubmit();
  const [search, setSearch] = useState(qs.get("q"));

  async function bulk(action: "publish" | "draft" | "archive" | "feature" | "unfeature") {
    const r = await run(() => adminApi<{ count: number }>("/admin/products/bulk", { method: "POST", body: { ids: picked, action } }));
    if (r) {
      setPicked([]);
      void q.reload();
    }
  }

  const rows = q.data?.rows ?? [];
  const all = rows.length > 0 && rows.every((r) => picked.includes(r.id));

  return (
    <>
      <PageHeader
        title={t("navProducts")}
        subtitle={q.data ? t("results", { n: q.data.total }) : undefined}
        actions={
          can("catalog.edit") && (
            <Link href="/admin/products/new" className="btn btn-primary btn-sm">
              + {t("newProduct")}
            </Link>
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
          <input className="input" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("productSearchHint")} />
        </label>
        <label className="field">
          <span>{t("status")}</span>
          <select className="input" value={qs.get("status")} onChange={(e) => qs.set({ status: e.target.value })}>
            <option value="">{t("all")}</option>
            <option value="ACTIVE">{t("stActive")}</option>
            <option value="DRAFT">{t("stDraft")}</option>
            <option value="ARCHIVED">{t("stArchived")}</option>
          </select>
        </label>
        <label className="field">
          <span>{t("category")}</span>
          <select className="input" value={qs.get("categoryId")} onChange={(e) => qs.set({ categoryId: e.target.value })}>
            <option value="">{t("all")}</option>
            {cats.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {pickText(c.name, locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t("stock")}</span>
          <select className="input" value={qs.get("stock")} onChange={(e) => qs.set({ stock: e.target.value })}>
            <option value="">{t("all")}</option>
            <option value="low">{t("lowStock")}</option>
            <option value="out">{t("soldOut")}</option>
          </select>
        </label>
        <label className="chip !min-h-12">
          <input type="checkbox" className="sr-only" checked={qs.get("has3d") === "true"} onChange={(e) => qs.set({ has3d: e.target.checked ? "true" : null })} />
          {t("with3d")}
        </label>
        <button className="btn btn-ghost">{t("search")}</button>
      </form>

      {picked.length > 0 && can("catalog.publish") && (
        <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-toy bg-ink p-3 text-bg" role="region" aria-label={t("actions")}>
          <span className="me-2 text-sm font-semibold">{t("picked", { n: picked.length })}</span>
          <button type="button" disabled={busy} className="btn btn-sm !min-h-9 bg-surface text-ink" onClick={() => bulk("publish")}>
            {t("publish")}
          </button>
          <button type="button" disabled={busy} className="btn btn-sm !min-h-9 bg-surface text-ink" onClick={() => bulk("draft")}>
            {t("toDraft")}
          </button>
          <button type="button" disabled={busy} className="btn btn-sm !min-h-9 bg-surface text-ink" onClick={() => bulk("feature")}>
            {t("feature")}
          </button>
          <button type="button" disabled={busy} className="btn btn-sm !min-h-9 bg-surface text-ink" onClick={() => bulk("unfeature")}>
            {t("unfeature")}
          </button>
          <button type="button" disabled={busy} className="btn btn-sm !min-h-9 bg-surface text-ink" onClick={() => bulk("archive")}>
            {t("archive")}
          </button>
          <button type="button" className="ms-auto text-sm font-semibold underline" onClick={() => setPicked([])}>
            {t("cancel")}
          </button>
        </div>
      )}

      {q.error && !q.data ? (
        <ErrorBox error={q.error} retry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>{t("noProducts")}</Empty>
      ) : (
        <div className={`card overflow-x-auto transition-opacity ${q.loading ? "opacity-60" : ""}`}>
          <table className="atable">
            <thead>
              <tr>
                {can("catalog.publish") && (
                  <th scope="col" className="w-10">
                    <input type="checkbox" aria-label={t("pickAll")} checked={all} onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.id) : [])} />
                  </th>
                )}
                <th scope="col">{t("product")}</th>
                <th scope="col">{t("status")}</th>
                <th scope="col">{t("category")}</th>
                <th scope="col" className="text-end">
                  {t("price")}
                </th>
                <th scope="col" className="text-end">
                  {t("stock")}
                </th>
                <th scope="col" className="text-end">
                  {t("sold")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const pic = r.image?.url ?? posterOf(r.toy, null, toys);
                return (
                  <tr key={r.id}>
                    {can("catalog.publish") && (
                      <td>
                        <input type="checkbox" aria-label={r.name} checked={picked.includes(r.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} />
                      </td>
                    )}
                    <td>
                      <div className="flex min-w-[16rem] items-center gap-3">
                        <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2">
                          {pic ? <img src={pic} alt="" className="size-full object-contain" loading="lazy" /> : <span aria-hidden>🧸</span>}
                        </span>
                        <span className="min-w-0">
                          <Link href={`/admin/products/${r.id}`} className="block truncate font-semibold hover:text-primary hover:underline">
                            {r.name}
                          </Link>
                          <span className="flex flex-wrap gap-1.5 text-xs text-muted">
                            <span className="num">{r.slug}</span>
                            {(r.toy || r.hasUpload) && <Badge tone="info">3D</Badge>}
                            {r.variants > 1 && <span>· {t("nVariants", { n: r.variants })}</span>}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <Badge tone={STATUS_TONE[r.status]}>{t(STATUS_KEY[r.status])}</Badge>
                    </td>
                    <td className="text-muted">{r.category ?? "—"}</td>
                    <td className="num whitespace-nowrap text-end">{money(r.priceMinor, locale)}</td>
                    <td className="text-end">
                      <Badge tone={r.stock === 0 ? "bad" : r.low ? "warn" : "neutral"}>
                        <span className="num">{r.stock}</span>
                      </Badge>
                    </td>
                    <td className="num text-end text-muted">{r.salesCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {q.data && <Pager page={Number(qs.get("page")) || 1} pages={q.data.pages} onPage={(p) => qs.set({ page: p })} />}
    </>
  );
}
