"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  INTERESTS,
  INTEREST_KEYS,
  MATERIALS,
  MATERIAL_KEYS,
  OCCASIONS,
  OCCASION_KEYS,
  pickText,
  SAFETY_KEYS,
  SAFETY_WARNINGS,
  SETTINGS_OF_USE,
  SETTING_OF_USE_LABELS,
  SKILLS,
  SKILL_KEYS,
  type LocalizedText,
} from "@toyverse/shared";
import { money } from "@/lib/format";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import { MediaPicker, thumbOf, type MediaItem } from "../MediaPicker";
import { ModelPreview, type ModelInfo } from "../ModelPreview";
import { posterOf, useToyLibrary, type LibraryToy } from "../toys";
import { Badge, Card, ChipPicker, cleanText, Dialog, ErrorBox, LangText, Loading, MoneyField, NumberField, PageHeader, SaveBar, SelectField, TextField, Toggle, useData, useSubmit } from "../ui";
import { STATUS_KEY, STATUS_TONE } from "./Products";

type Status = "DRAFT" | "ACTIVE" | "ARCHIVED";
interface VariantDraft {
  key: string;
  id?: string;
  sku: string;
  barcode: string;
  name: LocalizedText;
  color: string;
  toyVariant: string | null;
  modelMediaId: string | null;
  priceMinor: number | null;
  compareAtMinor: number | null;
  costMinor: number | null | undefined;
  initialStock: number | null;
  stock?: number;
  lowStockAt: number | null;
  weightGrams: number | null;
  isDefault: boolean;
  isActive: boolean;
}
interface Draft {
  slug: string;
  status: Status;
  name: LocalizedText;
  shortDescription: LocalizedText;
  description: LocalizedText;
  categoryId: string;
  brandId: string;
  ageMinMonths: number;
  ageMaxMonths: number | null;
  interests: string[];
  skills: string[];
  settingOfUse: (typeof SETTINGS_OF_USE)[number];
  occasions: string[];
  safety: string[];
  materials: string[];
  tags: string;
  widthCm: number | null;
  heightCm: number | null;
  depthCm: number | null;
  weightGrams: number | null;
  pieces: number | null;
  source: "library" | "upload" | "none";
  modelToyId: string | null;
  modelMediaId: string | null;
  modelUrl: string | null;
  viewer: { autoRotate: boolean; background: string; exploded: boolean; hotspots: { part: string; label: LocalizedText }[] };
  arEnabled: boolean;
  isFeatured: boolean;
  isNew: boolean;
  giftWrapAvailable: boolean;
  seo: { title: LocalizedText; description: LocalizedText };
  variants: VariantDraft[];
  media: { mediaId: string; variantId: string | null; url: string }[];
  related: { productId: string; kind: "RELATED" | "ACCESSORY"; name: string }[];
}

interface ProductDetail {
  id: string;
  slug: string;
  status: Status;
  name: LocalizedText;
  shortDescription: LocalizedText | null;
  description: LocalizedText | null;
  categoryId: string | null;
  brandId: string | null;
  ageMinMonths: number;
  ageMaxMonths: number | null;
  interests: string[];
  skills: string[];
  settingOfUse: Draft["settingOfUse"];
  occasions: string[];
  safety: string[];
  materials: string[];
  tags: string[];
  widthCm: number | null;
  heightCm: number | null;
  depthCm: number | null;
  weightGrams: number | null;
  pieces: number | null;
  modelToyId: string | null;
  viewer: { autoRotate?: boolean; background?: string | null; exploded?: boolean; hotspots?: { part: string; label: LocalizedText }[] } | null;
  arEnabled: boolean;
  isFeatured: boolean;
  isNew: boolean;
  giftWrapAvailable: boolean;
  seo: { title?: LocalizedText; description?: LocalizedText } | null;
  variants: { id: string; sku: string; barcode: string | null; name: LocalizedText | null; options: Record<string, string> | null; toyVariant: string | null; modelMediaId: string | null; priceMinor: number; compareAtMinor: number | null; costMinor?: number; stock: number; lowStockAt: number | null; weightGrams: number | null; isDefault: boolean; isActive: boolean }[];
  media: { mediaId: string; variantId: string | null; kind: string; url: string; image: MediaItem["image"] }[];
  related: { productId: string; kind: "RELATED" | "ACCESSORY" }[];
  model: { id: string; url: string; originalName: string | null } | null;
}

let counter = 0;
const key = () => `v${++counter}`;

const blankVariant = (isDefault: boolean, toyVariant: string | null = null): VariantDraft => ({
  key: key(),
  sku: "",
  barcode: "",
  name: {},
  color: "",
  toyVariant,
  modelMediaId: null,
  priceMinor: null,
  compareAtMinor: null,
  costMinor: undefined,
  initialStock: 0,
  lowStockAt: null,
  weightGrams: null,
  isDefault,
  isActive: true,
});

const NEW: Draft = {
  slug: "",
  status: "DRAFT",
  name: {},
  shortDescription: {},
  description: {},
  categoryId: "",
  brandId: "",
  ageMinMonths: 36,
  ageMaxMonths: null,
  interests: [],
  skills: [],
  settingOfUse: "indoor",
  occasions: [],
  safety: [],
  materials: [],
  tags: "",
  widthCm: null,
  heightCm: null,
  depthCm: null,
  weightGrams: null,
  pieces: null,
  source: "library",
  modelToyId: null,
  modelMediaId: null,
  modelUrl: null,
  viewer: { autoRotate: true, background: "", exploded: true, hotspots: [] },
  arEnabled: true,
  isFeatured: false,
  isNew: true,
  giftWrapAvailable: true,
  seo: { title: {}, description: {} },
  variants: [],
  media: [],
  related: [],
};

function fromDetail(p: ProductDetail, names: Map<string, string>): Draft {
  return {
    slug: p.slug,
    status: p.status,
    name: p.name,
    shortDescription: p.shortDescription ?? {},
    description: p.description ?? {},
    categoryId: p.categoryId ?? "",
    brandId: p.brandId ?? "",
    ageMinMonths: p.ageMinMonths,
    ageMaxMonths: p.ageMaxMonths,
    interests: p.interests,
    skills: p.skills,
    settingOfUse: p.settingOfUse,
    occasions: p.occasions,
    safety: p.safety,
    materials: p.materials,
    tags: p.tags.join(", "),
    widthCm: p.widthCm,
    heightCm: p.heightCm,
    depthCm: p.depthCm,
    weightGrams: p.weightGrams,
    pieces: p.pieces,
    source: p.model ? "upload" : p.modelToyId ? "library" : "none",
    modelToyId: p.modelToyId,
    modelMediaId: p.model?.id ?? null,
    modelUrl: p.model?.url ?? null,
    viewer: { autoRotate: p.viewer?.autoRotate ?? true, background: p.viewer?.background ?? "", exploded: p.viewer?.exploded ?? true, hotspots: p.viewer?.hotspots ?? [] },
    arEnabled: p.arEnabled,
    isFeatured: p.isFeatured,
    isNew: p.isNew,
    giftWrapAvailable: p.giftWrapAvailable,
    seo: { title: p.seo?.title ?? {}, description: p.seo?.description ?? {} },
    variants: p.variants
      .filter((v) => v.isActive)
      .map((v) => ({
        key: key(),
        id: v.id,
        sku: v.sku,
        barcode: v.barcode ?? "",
        name: v.name ?? {},
        color: v.options?.color ?? "",
        toyVariant: v.toyVariant,
        modelMediaId: v.modelMediaId,
        priceMinor: v.priceMinor,
        compareAtMinor: v.compareAtMinor,
        costMinor: v.costMinor,
        initialStock: null,
        stock: v.stock,
        lowStockAt: v.lowStockAt,
        weightGrams: v.weightGrams,
        isDefault: v.isDefault,
        isActive: true,
      })),
    media: p.media.filter((m) => m.kind === "IMAGE").map((m) => ({ mediaId: m.mediaId, variantId: m.variantId, url: m.image ? thumbOf({ url: m.url, image: m.image }) : m.url })),
    related: p.related.map((r) => ({ ...r, name: names.get(r.productId) ?? r.productId })),
  };
}

function toBody(d: Draft) {
  const opt = (v: string) => v.trim() || null;
  return {
    slug: d.slug.trim(),
    status: d.status,
    name: cleanText(d.name) ?? {},
    shortDescription: cleanText(d.shortDescription) ?? undefined,
    description: cleanText(d.description) ?? undefined,
    categoryId: opt(d.categoryId),
    brandId: opt(d.brandId),
    ageMinMonths: d.ageMinMonths,
    ageMaxMonths: d.ageMaxMonths,
    interests: d.interests,
    skills: d.skills,
    settingOfUse: d.settingOfUse,
    occasions: d.occasions,
    safety: d.safety,
    materials: d.materials,
    tags: d.tags
      .split(/[,،]/)
      .map((x) => x.trim())
      .filter(Boolean),
    widthCm: d.widthCm,
    heightCm: d.heightCm,
    depthCm: d.depthCm,
    weightGrams: d.weightGrams,
    pieces: d.pieces,
    modelToyId: d.source === "library" ? d.modelToyId : null,
    modelMediaId: d.source === "upload" ? d.modelMediaId : null,
    viewer: { autoRotate: d.viewer.autoRotate, background: d.viewer.background || null, exploded: d.viewer.exploded, hotspots: d.viewer.hotspots.filter((h) => h.part && cleanText(h.label)).map((h) => ({ part: h.part, label: cleanText(h.label)! })) },
    arEnabled: d.arEnabled,
    isFeatured: d.isFeatured,
    isNew: d.isNew,
    giftWrapAvailable: d.giftWrapAvailable,
    seo: { title: cleanText(d.seo.title) ?? undefined, description: cleanText(d.seo.description) ?? undefined },
    variants: d.variants.map((v) => ({
      ...(v.id ? { id: v.id } : {}),
      sku: v.sku.trim(),
      barcode: opt(v.barcode),
      name: cleanText(v.name) ?? undefined,
      options: v.color ? { color: v.color } : {},
      toyVariant: d.source === "library" ? v.toyVariant : null,
      modelMediaId: v.modelMediaId,
      priceMinor: v.priceMinor ?? 0,
      compareAtMinor: v.compareAtMinor,
      ...(v.costMinor !== undefined ? { costMinor: v.costMinor ?? 0 } : {}),
      ...(!v.id && v.initialStock ? { initialStock: v.initialStock } : {}),
      lowStockAt: v.lowStockAt,
      weightGrams: v.weightGrams,
      isDefault: v.isDefault,
      isActive: v.isActive,
    })),
    media: d.media.map((m) => ({ mediaId: m.mediaId, variantId: m.variantId })),
    related: d.related.map((r) => ({ productId: r.productId, kind: r.kind })),
  };
}

const AGE_STEPS = [0, 3, 6, 9, 12, 18, 24, 36, 48, 60, 72, 84, 96, 108, 120, 132, 144, 156, 168, 180, 192];

export function ProductEditor({ id }: { id: string | null }) {
  const { t, locale, can } = useAdmin();
  const router = useRouter();
  const toys = useToyLibrary();
  const q = useData<ProductDetail>(id ? `/admin/products/${id}` : null);
  const cats = useData<{ id: string; name: LocalizedText }[]>("/admin/categories");
  const brands = useData<{ id: string; name: string }[]>("/admin/brands");
  const [draft, setDraft] = useState<Draft | null>(id ? null : { ...NEW, variants: [blankVariant(true)] });
  const [base, setBase] = useState(id ? "" : JSON.stringify(draft));
  const { busy, errors, run } = useSubmit();
  const [picking, setPicking] = useState<"images" | "model" | "toy" | "related" | null>(null);
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [previewVariant, setPreviewVariant] = useState<string | null>(null);

  // The names of related products (the detail only has their ids).
  const relatedIds = q.data?.related.map((r) => r.productId).join(",") ?? "";
  useEffect(() => {
    if (!q.data) return;
    let stop = false;
    (async () => {
      const names = new Map<string, string>();
      for (const r of q.data!.related) {
        try {
          const p = await adminApi<ProductDetail>(`/admin/products/${r.productId}`);
          names.set(r.productId, pickText(p.name, locale));
        } catch {
          /* a removed product keeps its id as its name */
        }
      }
      if (stop) return;
      const d = fromDetail(q.data!, names);
      setDraft(d);
      setBase(JSON.stringify(d));
    })();
    return () => {
      stop = true;
    };
  }, [q.data, relatedIds]);

  const dirty = draft !== null && JSON.stringify(draft) !== base;
  const patch = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const patchVariant = (k: string, p: Partial<VariantDraft>) => setDraft((d) => (d ? { ...d, variants: d.variants.map((v) => (v.key === k ? { ...v, ...p } : p.isDefault ? { ...v, isDefault: false } : v)) } : d));
  const toy: LibraryToy | null = draft?.modelToyId && toys ? (toys[draft.modelToyId] ?? null) : null;
  const toyColours = toy ? Object.entries(toy.variants) : [];

  const err = (path: string) => errors[path];
  const canPrice = can("prices.edit");
  const canPublish = can("catalog.publish");
  const canEdit = can("catalog.edit");

  async function save() {
    if (!draft) return;
    const body = toBody(draft);
    const r = await run(() => (id ? adminApi<{ id: string }>(`/admin/products/${id}`, { method: "PUT", body }) : adminApi<{ id: string }>("/admin/products", { method: "POST", body })));
    if (!r) return;
    setBase(JSON.stringify(draft));
    if (!id) router.replace(`/admin/products/${r.id}`);
    else void q.reload();
  }

  async function suggestSlug() {
    if (!draft) return;
    const name = draft.name.en || draft.name.he || draft.name.ar || "";
    if (!name.trim()) return;
    const r = await adminApi<{ slug: string }>(`/admin/slug?kind=product&name=${encodeURIComponent(name)}`).catch(() => null);
    if (r) patch({ slug: r.slug });
  }

  async function duplicate() {
    if (!id) return;
    const r = await run(() => adminApi<{ id: string }>(`/admin/products/${id}/duplicate`, { method: "POST" }), "duplicated");
    if (r) router.push(`/admin/products/${r.id}`);
  }

  async function makeBarcode(v: VariantDraft) {
    if (!v.id) return;
    const r = await run(() => adminApi<{ barcode: string }>(`/admin/variants/${v.id}/barcode`, { method: "POST" }), null);
    if (r) {
      patchVariant(v.key, { barcode: r.barcode });
      setBase((b) => {
        const parsed = JSON.parse(b) as Draft;
        parsed.variants = parsed.variants.map((x) => (x.id === v.id ? { ...x, barcode: r.barcode } : x));
        return JSON.stringify(parsed);
      });
    }
  }

  const ageOptions = useMemo(() => AGE_STEPS.map((m) => ({ value: String(m), label: m < 24 ? t("ageMonths", { n: m }) : t("ageYears", { n: m / 12 }) })), [t]);

  if (id && q.error && !q.data) return <ErrorBox error={q.error} retry={q.reload} />;
  if (!draft) return <Loading />;

  const title = pickText(draft.name, locale) || t("newProduct");
  const previewColour = previewVariant ?? draft.variants.find((v) => v.isDefault)?.toyVariant ?? toyColours[0]?.[0] ?? null;

  return (
    <>
      <PageHeader
        title={title}
        back={{ href: "/admin/products", label: t("navProducts") }}
        subtitle={id && <Badge tone={STATUS_TONE[draft.status]}>{t(STATUS_KEY[draft.status])}</Badge>}
        actions={
          id && (
            <>
              <a href={`/${locale}/p/${draft.slug}?preview=1`} target="_blank" rel="noopener" className="btn btn-ghost btn-sm">
                {t("viewInShop")} <span aria-hidden>↗</span>
              </a>
              {canEdit && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={duplicate} disabled={busy}>
                  {t("duplicate")}
                </button>
              )}
            </>
          )
        }
      />
      <fieldset disabled={!canEdit} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-6">
          <Card title={t("basics")}>
            <div className="space-y-4">
              <LangText label={t("productName")} value={draft.name} onChange={(name) => patch({ name })} required maxLength={140} error={err("name")} />
              <LangText label={t("shortDescription")} value={draft.shortDescription} onChange={(shortDescription) => patch({ shortDescription })} multiline rows={2} maxLength={300} hint={t("shortDescriptionHint")} />
              <LangText label={t("description")} value={draft.description} onChange={(description) => patch({ description })} multiline rows={7} maxLength={8000} hint={t("descriptionHint")} />
            </div>
          </Card>

          <Card
            title={t("pictures")}
            actions={
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicking("images")}>
                + {t("addPictures")}
              </button>
            }
          >
            {draft.media.length === 0 ? (
              <p className="text-sm text-muted">{draft.modelToyId ? t("noPicturesPoster") : t("noPicturesYet")}</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {draft.media.map((m, i) => (
                  <li key={m.mediaId} className="overflow-hidden rounded-xl ring-1 ring-line">
                    <img src={m.url} alt="" className="aspect-square w-full bg-surface-2 object-cover" />
                    <div className="space-y-1.5 p-2">
                      {i === 0 && <Badge tone="info">{t("mainPicture")}</Badge>}
                      {draft.variants.some((v) => v.id) && draft.variants.length > 1 && (
                        <select aria-label={t("pictureVariant")} className="input !min-h-9 !py-1 text-xs" value={m.variantId ?? ""} onChange={(e) => patch({ media: draft.media.map((x) => (x.mediaId === m.mediaId ? { ...x, variantId: e.target.value || null } : x)) })}>
                          <option value="">{t("allVariants")}</option>
                          {draft.variants
                            .filter((v) => v.id)
                            .map((v) => (
                              <option key={v.id} value={v.id}>
                                {pickText(v.name, locale) || v.sku}
                              </option>
                            ))}
                        </select>
                      )}
                      <div className="flex gap-1">
                        <button type="button" className="btn btn-ghost btn-sm !min-h-8 flex-1 !px-2" disabled={i === 0} onClick={() => patch({ media: move(draft.media, i, -1) })} aria-label={t("moveEarlier")}>
                          <span aria-hidden className="rtl:rotate-180">
                            ←
                          </span>
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm !min-h-8 flex-1 !px-2" disabled={i === draft.media.length - 1} onClick={() => patch({ media: move(draft.media, i, 1) })} aria-label={t("moveLater")}>
                          <span aria-hidden className="rtl:rotate-180">
                            →
                          </span>
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm !min-h-8 flex-1 !px-2 text-accent" onClick={() => patch({ media: draft.media.filter((x) => x.mediaId !== m.mediaId) })} aria-label={t("remove")}>
                          ✕
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title={t("variantsPrices")}
            actions={
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => patch({ variants: [...draft.variants, blankVariant(false, toyColours.find(([c]) => !draft.variants.some((v) => v.toyVariant === c))?.[0] ?? null)] })} disabled={draft.variants.length >= 60}>
                + {t("addVariant")}
              </button>
            }
          >
            <p className="mb-4 text-sm text-muted">{t("variantsHint")}</p>
            {err("variants") && <p className="mb-3 text-sm font-semibold text-accent">{err("variants")}</p>}
            <ol className="space-y-4">
              {draft.variants.map((v, i) => (
                <li key={v.key} className="rounded-toy bg-surface-2/60 p-4 ring-1 ring-line">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">
                      {pickText(v.name, locale) || t("variantN", { n: i + 1 })}
                      {v.id && <span className="num ms-2 text-sm font-normal text-muted">{t("inStockN", { n: v.stock ?? 0 })}</span>}
                    </p>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 text-sm font-semibold">
                        <input type="radio" name="default-variant" checked={v.isDefault} onChange={() => patchVariant(v.key, { isDefault: true })} />
                        {t("mainVariant")}
                      </label>
                      {draft.variants.length > 1 && (
                        <button type="button" className="text-sm font-semibold text-accent underline" onClick={() => patch({ variants: ensureDefault(draft.variants.filter((x) => x.key !== v.key)) })}>
                          {v.id ? t("stopSelling") : t("remove")}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="sm:col-span-2">
                      <LangText label={t("variantName")} value={v.name} onChange={(name) => patchVariant(v.key, { name })} maxLength={80} hint={t("variantNameHint")} />
                    </div>
                    <TextField label={t("sku")} value={v.sku} onChange={(sku) => patchVariant(v.key, { sku: sku.toUpperCase() })} dir="ltr" required maxLength={60} error={err(`variants.${i}.sku`)} />
                    <Field2 label={t("barcode")} error={err(`variants.${i}.barcode`)}>
                      <div className="flex gap-1.5">
                        <input className="input num" dir="ltr" inputMode="numeric" value={v.barcode} maxLength={20} onChange={(e) => patchVariant(v.key, { barcode: e.target.value.replace(/\s/g, "") })} aria-label={t("barcode")} />
                        {v.id && !v.barcode && (
                          <button type="button" className="btn btn-ghost btn-sm !min-h-12 shrink-0 !px-3" onClick={() => makeBarcode(v)} title={t("makeBarcode")}>
                            {t("makeBarcodeShort")}
                          </button>
                        )}
                      </div>
                    </Field2>
                    <MoneyField label={t("price")} value={v.priceMinor} onChange={(priceMinor) => patchVariant(v.key, { priceMinor })} required error={err(`variants.${i}.priceMinor`)} />
                    <MoneyField label={t("compareAt")} value={v.compareAtMinor} onChange={(compareAtMinor) => patchVariant(v.key, { compareAtMinor })} hint={t("compareAtHint")} />
                    {canPrice && v.costMinor !== undefined ? (
                      <MoneyField label={t("cost")} value={v.costMinor} onChange={(costMinor) => patchVariant(v.key, { costMinor })} hint={v.costMinor && v.priceMinor ? t("marginN", { n: Math.round(((v.priceMinor - v.costMinor) / v.priceMinor) * 100) }) : t("costHint")} />
                    ) : canPrice ? (
                      <div className="field">
                        <span className="text-sm font-semibold">{t("cost")}</span>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => patchVariant(v.key, { costMinor: null })}>
                          + {t("addCost")}
                        </button>
                      </div>
                    ) : (
                      <span />
                    )}
                    {v.id ? (
                      <div className="field">
                        <span className="text-sm font-semibold">{t("stock")}</span>
                        <Link href={`/admin/inventory?q=${encodeURIComponent(v.sku)}`} className="btn btn-ghost btn-sm">
                          <span className="num">{v.stock ?? 0}</span> · {t("adjustStock")}
                        </Link>
                      </div>
                    ) : (
                      <NumberField label={t("openingStock")} value={v.initialStock} onChange={(initialStock) => patchVariant(v.key, { initialStock })} min={0} max={100000} />
                    )}
                    <NumberField label={t("lowStockAt")} value={v.lowStockAt} onChange={(lowStockAt) => patchVariant(v.key, { lowStockAt })} min={0} hint={t("lowStockAtHint")} />
                    {draft.source === "library" && toyColours.length > 0 ? (
                      <SelectField label={t("toyColour")} value={v.toyVariant ?? ""} onChange={(c) => (patchVariant(v.key, { toyVariant: c || null }), setPreviewVariant(c || null))} options={[{ value: "", label: t("none") }, ...toyColours.map(([c, x]) => ({ value: c, label: pickText(x.name, locale) }))]} />
                    ) : (
                      <span />
                    )}
                    <Field2 label={t("swatch")}>
                      <div className="flex items-center gap-2">
                        <input type="color" className="h-12 w-14 cursor-pointer rounded-xl bg-surface p-1 ring-1 ring-line" value={v.color || "#ffffff"} onChange={(e) => patchVariant(v.key, { color: e.target.value })} aria-label={t("swatch")} />
                        {v.color && (
                          <button type="button" className="text-sm text-muted underline" onClick={() => patchVariant(v.key, { color: "" })}>
                            {t("remove")}
                          </button>
                        )}
                      </div>
                    </Field2>
                  </div>
                  {v.priceMinor !== null && v.compareAtMinor !== null && v.compareAtMinor > v.priceMinor && (
                    <p className="mt-2 text-sm text-muted">{t("onSaleShows", { was: money(v.compareAtMinor, locale), now: money(v.priceMinor, locale) })}</p>
                  )}
                </li>
              ))}
            </ol>
          </Card>

          <Card title={t("agePlay")}>
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <SelectField label={t("ageFrom")} value={String(draft.ageMinMonths)} onChange={(v) => patch({ ageMinMonths: Number(v) })} options={ageOptions} />
                <SelectField label={t("ageTo")} value={draft.ageMaxMonths === null ? "" : String(draft.ageMaxMonths)} onChange={(v) => patch({ ageMaxMonths: v === "" ? null : Number(v) })} options={[{ value: "", label: t("noUpperAge") }, ...ageOptions.filter((o) => Number(o.value) > draft.ageMinMonths)]} error={err("ageMaxMonths")} />
                <SelectField label={t("whereToPlay")} value={draft.settingOfUse} onChange={(settingOfUse) => patch({ settingOfUse })} options={SETTINGS_OF_USE.map((s) => ({ value: s, label: pickText(SETTING_OF_USE_LABELS[s], locale) }))} />
              </div>
              <ChipPicker legend={t("interests")} value={draft.interests} onChange={(interests) => patch({ interests })} options={INTEREST_KEYS.map((k) => ({ value: k, label: pickText(INTERESTS[k], locale) }))} />
              <ChipPicker legend={t("skills")} value={draft.skills} onChange={(skills) => patch({ skills })} options={SKILL_KEYS.map((k) => ({ value: k, label: pickText(SKILLS[k], locale) }))} />
              <ChipPicker legend={t("occasions")} value={draft.occasions} onChange={(occasions) => patch({ occasions })} options={OCCASION_KEYS.map((k) => ({ value: k, label: pickText(OCCASIONS[k], locale) }))} />
              <ChipPicker legend={t("materials")} value={draft.materials} onChange={(materials) => patch({ materials })} options={MATERIAL_KEYS.map((k) => ({ value: k, label: pickText(MATERIALS[k], locale) }))} />
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">{t("safety")}</legend>
                <div className="grid gap-2 md:grid-cols-2">
                  {SAFETY_KEYS.map((k) => (
                    <label key={k} className="flex items-start gap-2.5 rounded-xl bg-surface-2/60 p-3 text-sm">
                      <input type="checkbox" className="mt-0.5" checked={draft.safety.includes(k)} onChange={(e) => patch({ safety: e.target.checked ? [...draft.safety, k] : draft.safety.filter((x) => x !== k) })} />
                      {pickText(SAFETY_WARNINGS[k], locale)}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </Card>

          <Card
            title={t("sizeWeight")}
            actions={
              info && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => patch({ widthCm: info.sizeCm[0], heightCm: info.sizeCm[1], depthCm: info.sizeCm[2] })}>
                  {t("useModelSize")}
                </button>
              )
            }
          >
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <NumberField label={t("width")} value={draft.widthCm} onChange={(widthCm) => patch({ widthCm })} step={0.1} min={0} suffix="cm" />
              <NumberField label={t("height")} value={draft.heightCm} onChange={(heightCm) => patch({ heightCm })} step={0.1} min={0} suffix="cm" />
              <NumberField label={t("depth")} value={draft.depthCm} onChange={(depthCm) => patch({ depthCm })} step={0.1} min={0} suffix="cm" />
              <NumberField label={t("weight")} value={draft.weightGrams} onChange={(weightGrams) => patch({ weightGrams })} min={0} suffix="g" />
              <NumberField label={t("pieces")} value={draft.pieces} onChange={(pieces) => patch({ pieces })} min={1} />
            </div>
          </Card>

          <Card
            title={t("relatedToys")}
            actions={
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicking("related")} disabled={draft.related.length >= 24}>
                + {t("addRelated")}
              </button>
            }
          >
            {draft.related.length === 0 ? (
              <p className="text-sm text-muted">{t("relatedHint")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {draft.related.map((r) => (
                  <li key={r.productId} className="flex flex-wrap items-center justify-between gap-3 py-2">
                    <span className="font-semibold">{r.name}</span>
                    <span className="flex items-center gap-2">
                      <select aria-label={t("relationKind")} className="input !min-h-9 !w-auto !py-1 text-sm" value={r.kind} onChange={(e) => patch({ related: draft.related.map((x) => (x.productId === r.productId ? { ...x, kind: e.target.value as "RELATED" | "ACCESSORY" } : x)) })}>
                        <option value="RELATED">{t("relRelated")}</option>
                        <option value="ACCESSORY">{t("relAccessory")}</option>
                      </select>
                      <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-3" aria-label={`${t("remove")}: ${r.name}`} onClick={() => patch({ related: draft.related.filter((x) => x.productId !== r.productId) })}>
                        ✕
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t("seoTitle")}>
            <p className="mb-4 text-sm text-muted">{t("seoHint")}</p>
            <div className="space-y-4">
              <LangText label={t("seoPageTitle")} value={draft.seo.title} onChange={(title) => patch({ seo: { ...draft.seo, title } })} maxLength={70} />
              <LangText label={t("seoDescription")} value={draft.seo.description} onChange={(description) => patch({ seo: { ...draft.seo, description } })} multiline rows={2} maxLength={170} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title={t("publishing")}>
            <div className="space-y-3">
              <SelectField
                label={t("status")}
                value={draft.status}
                onChange={(status) => patch({ status })}
                options={(["DRAFT", "ACTIVE", "ARCHIVED"] as const).filter((s) => canPublish || s === draft.status || (s !== "ACTIVE" && draft.status !== "ACTIVE")).map((s) => ({ value: s, label: t(STATUS_KEY[s]) }))}
                hint={!canPublish ? t("publishNeedsRole") : draft.status === "DRAFT" ? t("draftHint") : undefined}
              />
              <div className="flex items-end gap-2">
                <TextField className="flex-1" label={t("address")} value={draft.slug} onChange={(slug) => patch({ slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} dir="ltr" required maxLength={80} hint={`/${locale}/p/${draft.slug || "…"}`} error={err("slug")} />
              </div>
              <button type="button" className="text-sm font-semibold text-primary underline" onClick={suggestSlug}>
                {t("slugFromName")}
              </button>
              <Toggle label={t("featured")} hint={t("featuredHint")} checked={draft.isFeatured} onChange={(isFeatured) => patch({ isFeatured })} />
              <Toggle label={t("markNew")} checked={draft.isNew} onChange={(isNew) => patch({ isNew })} />
              <Toggle label={t("giftWrapOk")} checked={draft.giftWrapAvailable} onChange={(giftWrapAvailable) => patch({ giftWrapAvailable })} />
            </div>
          </Card>

          <Card title={t("organisation")}>
            <div className="space-y-3">
              <SelectField label={t("category")} value={draft.categoryId} onChange={(categoryId) => patch({ categoryId })} options={[{ value: "", label: t("none") }, ...(cats.data ?? []).map((c) => ({ value: c.id, label: pickText(c.name, locale) }))]} />
              <SelectField label={t("brand")} value={draft.brandId} onChange={(brandId) => patch({ brandId })} options={[{ value: "", label: t("none") }, ...(brands.data ?? []).map((b) => ({ value: b.id, label: b.name }))]} />
              <TextField label={t("tags")} value={draft.tags} onChange={(tags) => patch({ tags })} hint={t("tagsHint")} />
            </div>
          </Card>

          <Card title={t("model3d")}>
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("model3d")}>
                {(["library", "upload", "none"] as const).map((s) => (
                  <label key={s} className="chip">
                    <input type="radio" className="sr-only" name="model-source" checked={draft.source === s} onChange={() => patch({ source: s })} />
                    {t(s === "library" ? "fromLibrary" : s === "upload" ? "ownGlb" : "no3d")}
                  </label>
                ))}
              </div>
              {draft.source === "library" && (
                <div className="flex items-center gap-3">
                  {draft.modelToyId && <img src={posterOf(draft.modelToyId, null, toys) ?? ""} alt="" className="size-14 rounded-xl bg-surface-2 object-contain" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{toy ? pickText(toy.name, locale) : t("noToyChosen")}</p>
                    <button type="button" className="text-sm font-semibold text-primary underline" onClick={() => setPicking("toy")}>
                      {draft.modelToyId ? t("changeToy") : t("chooseToy")}
                    </button>
                  </div>
                </div>
              )}
              {draft.source === "upload" && (
                <div>
                  <p className="text-sm text-muted">{draft.modelMediaId ? t("glbChosen") : t("glbNone")}</p>
                  <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setPicking("model")}>
                    {draft.modelMediaId ? t("changeGlb") : t("chooseGlb")}
                  </button>
                </div>
              )}
              {draft.source !== "none" && (
                <>
                  {draft.source === "library" && toyColours.length > 1 && (
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("toyColour")}>
                      {toyColours.map(([c, x]) => (
                        <button key={c} type="button" aria-pressed={previewColour === c} onClick={() => setPreviewVariant(c)} className="chip !min-h-8 !px-3 !text-xs">
                          {pickText(x.name, locale)}
                        </button>
                      ))}
                    </div>
                  )}
                  <ModelPreview toyId={draft.source === "library" ? draft.modelToyId : null} variant={previewColour} url={draft.source === "upload" ? draft.modelUrl : null} background={draft.viewer.background || null} autoRotate={draft.viewer.autoRotate} onInfo={setInfo} height={300} />
                  <Toggle label={t("autoRotate")} checked={draft.viewer.autoRotate} onChange={(autoRotate) => patch({ viewer: { ...draft.viewer, autoRotate } })} />
                  <Toggle label={t("allowTakeApart")} hint={t("allowTakeApartHint")} checked={draft.viewer.exploded} onChange={(exploded) => patch({ viewer: { ...draft.viewer, exploded } })} />
                  <Toggle label={t("allowAr")} hint={t("allowArHint")} checked={draft.arEnabled} onChange={(arEnabled) => patch({ arEnabled })} />
                  <Field2 label={t("viewerBackground")}>
                    <div className="flex items-center gap-2">
                      <input type="color" className="h-12 w-14 cursor-pointer rounded-xl bg-surface p-1 ring-1 ring-line" value={draft.viewer.background || "#f3efff"} onChange={(e) => patch({ viewer: { ...draft.viewer, background: e.target.value } })} aria-label={t("viewerBackground")} />
                      {draft.viewer.background && (
                        <button type="button" className="text-sm text-muted underline" onClick={() => patch({ viewer: { ...draft.viewer, background: "" } })}>
                          {t("themeDefault")}
                        </button>
                      )}
                    </div>
                  </Field2>
                  {draft.source === "library" && toy && toy.parts.length > 1 && (
                    <Hotspots parts={toy.parts.map((p) => p.name)} value={draft.viewer.hotspots} onChange={(hotspots) => patch({ viewer: { ...draft.viewer, hotspots } })} />
                  )}
                </>
              )}
            </div>
          </Card>
        </div>
      </fieldset>
      {canEdit && <SaveBar dirty={dirty} busy={busy} onSave={save} onReset={() => setDraft(JSON.parse(base) as Draft)} />}

      <MediaPicker open={picking === "images"} onClose={() => setPicking(null)} multiple onPick={(items) => patch({ media: [...draft.media, ...items.filter((m) => !draft.media.some((x) => x.mediaId === m.id)).map((m) => ({ mediaId: m.id, variantId: null, url: thumbOf(m) }))].slice(0, 40) })} />
      <MediaPicker open={picking === "model"} onClose={() => setPicking(null)} kind="MODEL" onPick={([m]) => m && patch({ modelMediaId: m.id, modelUrl: m.url })} />
      <ToyPicker open={picking === "toy"} onClose={() => setPicking(null)} toys={toys} onPick={(toyId) => patch({ modelToyId: toyId, variants: draft.variants.map((v, i) => ({ ...v, toyVariant: toys?.[toyId] ? (Object.keys(toys[toyId]!.variants)[i] ?? Object.keys(toys[toyId]!.variants)[0] ?? null) : null })), viewer: { ...draft.viewer, hotspots: [] } })} />
      <ProductSearch open={picking === "related"} onClose={() => setPicking(null)} exclude={[id ?? "", ...draft.related.map((r) => r.productId)]} onPick={(p) => patch({ related: [...draft.related, { productId: p.id, kind: "RELATED", name: p.name }] })} />
    </>
  );
}

function ensureDefault(vs: VariantDraft[]) {
  return vs.some((v) => v.isDefault) ? vs : vs.map((v, i) => ({ ...v, isDefault: i === 0 }));
}

function move<T>(list: T[], i: number, by: number): T[] {
  const out = [...list];
  const [x] = out.splice(i, 1);
  out.splice(i + by, 0, x!);
  return out;
}

function Field2({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {error && <p className="text-xs font-semibold text-accent">{error}</p>}
    </div>
  );
}

function Hotspots({ parts, value, onChange }: { parts: string[]; value: { part: string; label: LocalizedText }[]; onChange: (v: { part: string; label: LocalizedText }[]) => void }) {
  const { t } = useAdmin();
  return (
    <div className="space-y-3 border-t border-line pt-3">
      <div>
        <p className="font-semibold">{t("hotspots")}</p>
        <p className="text-sm text-muted">{t("hotspotsHint")}</p>
      </div>
      {value.map((h, i) => (
        <div key={i} className="space-y-2 rounded-xl bg-surface-2/60 p-3">
          <div className="flex items-center gap-2">
            <select aria-label={t("hotspotPart")} className="input !min-h-10 !py-1 text-sm" value={h.part} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, part: e.target.value } : x)))}>
              {parts.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-ghost btn-sm !min-h-10 !px-3" aria-label={t("remove")} onClick={() => onChange(value.filter((_, j) => j !== i))}>
              ✕
            </button>
          </div>
          <LangText label={t("hotspotLabel")} value={h.label} onChange={(label) => onChange(value.map((x, j) => (j === i ? { ...x, label } : x)))} maxLength={80} />
        </div>
      ))}
      {value.length < 12 && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([...value, { part: parts[0]!, label: {} }])}>
          + {t("addHotspot")}
        </button>
      )}
    </div>
  );
}

export function ToyPicker({ open, onClose, toys, onPick }: { open: boolean; onClose: () => void; toys: Record<string, LibraryToy> | null; onPick: (id: string) => void }) {
  const { t, locale } = useAdmin();
  const [q, setQ] = useState("");
  const list = Object.values(toys ?? {}).filter((x) => !q || `${x.id} ${x.name.en} ${x.name.ar} ${x.name.he}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Dialog open={open} onClose={onClose} title={t("chooseToy")} wide>
      <input className="input mb-4" type="search" placeholder={t("search")} aria-label={t("search")} value={q} onChange={(e) => setQ(e.target.value)} />
      {!toys ? (
        <Loading />
      ) : (
        <ul className="grid max-h-[60svh] grid-cols-3 gap-3 overflow-y-auto p-1 sm:grid-cols-4 md:grid-cols-6">
          {list.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                className="block w-full rounded-xl bg-surface-2 p-2 text-center ring-1 ring-line hover:ring-2 hover:ring-primary"
                onClick={() => {
                  onPick(x.id);
                  onClose();
                }}
              >
                <img src={posterOf(x.id, null, toys) ?? ""} alt="" className="mx-auto aspect-square w-full object-contain" loading="lazy" />
                <span className="mt-1 block truncate text-xs font-semibold">{pickText(x.name, locale)}</span>
                <span className="block text-[0.65rem] text-muted">{t("nColours", { n: Object.keys(x.variants).length })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

export function ProductSearch({ open, onClose, onPick, exclude = [] }: { open: boolean; onClose: () => void; onPick: (p: { id: string; name: string; slug: string }) => void; exclude?: string[] }) {
  const { t, locale } = useAdmin();
  const [q, setQ] = useState("");
  const res = useData<{ rows: { id: string; name: string; slug: string; priceMinor: number; status: string }[] }>(open ? `/admin/products?q=${encodeURIComponent(q)}` : null);
  return (
    <Dialog open={open} onClose={onClose} title={t("findProduct")}>
      <input className="input mb-3" type="search" autoFocus placeholder={t("productSearchHint")} aria-label={t("search")} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="max-h-[50svh] divide-y divide-line overflow-y-auto">
        {(res.data?.rows ?? [])
          .filter((p) => !exclude.includes(p.id))
          .map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-2 py-2.5 text-start hover:bg-surface-2"
                onClick={() => {
                  onPick(p);
                  onClose();
                }}
              >
                <span className="min-w-0 truncate font-semibold">{p.name}</span>
                <span className="num shrink-0 text-sm text-muted">{money(p.priceMinor, locale)}</span>
              </button>
            </li>
          ))}
      </ul>
    </Dialog>
  );
}
