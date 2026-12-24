"use client";

import { useState } from "react";
import { pickText, type LocalizedText } from "@toyverse/shared";
import { money } from "@/lib/format";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import { MediaPicker, thumbOf } from "../MediaPicker";
import { Badge, cleanText, Dialog, Empty, Field, LangText, Loaded, MoneyField, PageHeader, TextField, Toggle, useData, useSubmit } from "../ui";

interface Bundle {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText | null;
  priceMinor: number;
  imageId: string | null;
  isActive: boolean;
  sortOrder: number;
  separateMinor: number;
  savingMinor: number;
  items: { variantId: string; quantity: number; sku: string; name: string; stock: number }[];
}
export interface VariantRow {
  variantId: string;
  productId: string;
  sku: string;
  barcode: string | null;
  name: string;
  variant: string;
  stock: number;
  lowStockAt: number | null;
  priceMinor: number;
  status: string;
  slug: string;
}
type Item = { variantId: string; quantity: number; label: string; priceMinor: number; stock: number };
type Draft = { id?: string; slug: string; name: LocalizedText; description: LocalizedText; priceMinor: number | null; imageId: string | null; imageUrl: string | null; isActive: boolean; sortOrder: number; items: Item[] };

export function Sets() {
  const { t, locale, canAny } = useAdmin();
  const q = useData<Bundle[]>("/admin/bundles");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picking, setPicking] = useState<"variant" | "image" | null>(null);
  const { busy, errors, run } = useSubmit();
  const edit = canAny("catalog.edit", "prices.edit");
  const separate = draft?.items.reduce((s, i) => s + i.priceMinor * i.quantity, 0) ?? 0;

  async function save() {
    if (!draft) return;
    const body = { slug: draft.slug.trim(), name: cleanText(draft.name) ?? {}, description: cleanText(draft.description) ?? undefined, priceMinor: draft.priceMinor ?? 0, imageId: draft.imageId, isActive: draft.isActive, sortOrder: draft.sortOrder, items: draft.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })) };
    const ok = await run(() => (draft.id ? adminApi(`/admin/bundles/${draft.id}`, { method: "PUT", body }) : adminApi("/admin/bundles", { method: "POST", body })));
    if (ok !== undefined) {
      setDraft(null);
      void q.reload();
    }
  }

  return (
    <>
      <PageHeader
        title={t("navSets")}
        subtitle={t("setsIntro")}
        actions={
          edit && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setDraft({ slug: "", name: {}, description: {}, priceMinor: null, imageId: null, imageUrl: null, isActive: true, sortOrder: q.data?.length ?? 0, items: [] })}>
              + {t("newSet")}
            </button>
          )
        }
      />
      <Loaded q={q}>
        {(list) =>
          list.length === 0 ? (
            <Empty>{t("noSets")}</Empty>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {list.map((b) => (
                <li key={b.id} className="card flex flex-col p-5">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <h2 className="text-lg font-bold">{pickText(b.name, locale)}</h2>
                    {!b.isActive && <Badge tone="warn">{t("hidden")}</Badge>}
                  </div>
                  <ul className="mb-3 space-y-1 text-sm">
                    {b.items.map((i) => (
                      <li key={i.variantId} className="flex justify-between gap-2">
                        <span className="truncate">
                          {i.quantity > 1 ? `${i.quantity}× ` : ""}
                          {i.name}
                        </span>
                        <Badge tone={i.stock === 0 ? "bad" : "neutral"}>{t("inStockN", { n: i.stock })}</Badge>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-auto">
                    <span className="num text-xl font-bold">{money(b.priceMinor, locale)}</span>{" "}
                    <span className="num text-sm text-muted line-through">{money(b.separateMinor, locale)}</span>
                  </p>
                  <p className="text-sm font-semibold text-[#15803d]">{t("savesN", { n: money(b.savingMinor, locale) })}</p>
                  {edit && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm mt-3"
                      onClick={async () => {
                        // Each toy's price today, for the "bought separately" total.
                        const prices = await Promise.all(b.items.map((i) => adminApi<{ priceMinor: number }>(`/admin/barcode/${encodeURIComponent(i.sku)}`).then((x) => x.priceMinor).catch(() => 0)));
                        setDraft({
                          id: b.id,
                          slug: b.slug,
                          name: b.name,
                          description: b.description ?? {},
                          priceMinor: b.priceMinor,
                          imageId: b.imageId,
                          imageUrl: null,
                          isActive: b.isActive,
                          sortOrder: b.sortOrder,
                          items: b.items.map((i, n) => ({ variantId: i.variantId, quantity: i.quantity, label: i.name, priceMinor: prices[n] ?? 0, stock: i.stock })),
                        });
                      }}
                    >
                      {t("edit")}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>

      <Dialog open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.id ? t("editSet") : t("newSet")} wide>
        {draft && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <LangText label={t("name")} value={draft.name} onChange={(name) => setDraft({ ...draft, name })} required maxLength={120} error={errors.name} />
            <TextField label={t("address")} value={draft.slug} onChange={(slug) => setDraft({ ...draft, slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} dir="ltr" required hint={t("addressHint")} error={errors.slug} />
            <LangText label={t("description")} value={draft.description} onChange={(description) => setDraft({ ...draft, description })} multiline rows={2} maxLength={2000} />
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">{t("toysInSet")}</legend>
              {errors.items && <p className="text-sm font-semibold text-accent">{errors.items}</p>}
              <ul className="divide-y divide-line rounded-xl ring-1 ring-line">
                {draft.items.map((i) => (
                  <li key={i.variantId} className="flex items-center gap-3 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{i.label}</span>
                    {i.priceMinor > 0 && <span className="num text-sm text-muted">{money(i.priceMinor, locale)}</span>}
                    <label className="sr-only" htmlFor={`qty-${i.variantId}`}>
                      {t("quantity")}
                    </label>
                    <input id={`qty-${i.variantId}`} type="number" min={1} max={20} className="input num !min-h-9 !w-20 !py-1" value={i.quantity} onChange={(e) => setDraft({ ...draft, items: draft.items.map((x) => (x.variantId === i.variantId ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x)) })} />
                    <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-3" aria-label={`${t("remove")}: ${i.label}`} onClick={() => setDraft({ ...draft, items: draft.items.filter((x) => x.variantId !== i.variantId) })}>
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn-ghost btn-sm" disabled={draft.items.length >= 12} onClick={() => setPicking("variant")}>
                + {t("addToy")}
              </button>
              <p className="text-xs text-muted">{t("setItemsHint")}</p>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              <MoneyField label={t("setPrice")} value={draft.priceMinor} onChange={(priceMinor) => setDraft({ ...draft, priceMinor })} required error={errors.priceMinor} hint={separate > 0 ? t("separatelyN", { n: money(separate, locale) }) : undefined} />
              <Field label={t("coverPicture")}>
                {(f) => (
                  <div className="flex items-center gap-2">
                    {draft.imageUrl && <img src={draft.imageUrl} alt="" className="size-12 rounded-lg object-cover" />}
                    <button id={f.id} type="button" className="btn btn-ghost btn-sm" onClick={() => setPicking("image")}>
                      {draft.imageId ? t("change") : t("choose")}
                    </button>
                  </div>
                )}
              </Field>
            </div>
            <Toggle label={t("showInShop")} checked={draft.isActive} onChange={(isActive) => setDraft({ ...draft, isActive })} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDraft(null)}>
                {t("cancel")}
              </button>
              <button className="btn btn-primary btn-sm" disabled={busy || draft.items.length < 2}>
                {busy ? t("saving") : t("save")}
              </button>
            </div>
          </form>
        )}
      </Dialog>
      <VariantSearch open={picking === "variant"} onClose={() => setPicking(null)} exclude={draft?.items.map((i) => i.variantId) ?? []} onPick={(v) => draft && setDraft({ ...draft, items: [...draft.items, { variantId: v.variantId, quantity: 1, label: v.variant ? `${v.name} · ${v.variant}` : v.name, priceMinor: v.priceMinor, stock: v.stock }] })} />
      <MediaPicker open={picking === "image"} onClose={() => setPicking(null)} onPick={([m]) => m && draft && setDraft({ ...draft, imageId: m.id, imageUrl: thumbOf(m) })} />
    </>
  );
}

/** Find one variant by name, SKU or barcode (scanners type into the box and press Enter). */
export function VariantSearch({ open, onClose, onPick, exclude = [] }: { open: boolean; onClose: () => void; onPick: (v: VariantRow) => void; exclude?: string[] }) {
  const { t, locale } = useAdmin();
  const [q, setQ] = useState("");
  const res = useData<{ rows: VariantRow[] }>(open ? `/admin/inventory?q=${encodeURIComponent(q)}` : null);
  return (
    <Dialog open={open} onClose={onClose} title={t("findToy")}>
      <input className="input mb-3" type="search" autoFocus placeholder={t("productSearchHint")} aria-label={t("search")} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="max-h-[50svh] divide-y divide-line overflow-y-auto">
        {(res.data?.rows ?? [])
          .filter((v) => !exclude.includes(v.variantId))
          .map((v) => (
            <li key={v.variantId}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-2 py-2.5 text-start hover:bg-surface-2"
                onClick={() => {
                  onPick(v);
                  onClose();
                }}
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{v.name}</span>
                  <span className="text-xs text-muted">
                    {v.variant} · <span className="num">{v.sku}</span> · {t("inStockN", { n: v.stock })}
                  </span>
                </span>
                <span className="num shrink-0 text-sm text-muted">{money(v.priceMinor, locale)}</span>
              </button>
            </li>
          ))}
      </ul>
    </Dialog>
  );
}
