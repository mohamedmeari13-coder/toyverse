import { ageLabel, INTERESTS, pickText, searchTokens, SKILLS, type Locale, type LocalizedText } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import type { Tx, Db } from "../../lib/db";
import { toyRef } from "../../lib/toys";

/**
 * What the storefront receives. Texts are already picked in the visitor's language (falling back
 * to another language rather than showing nothing). Cost prices, stock counts above "a few left",
 * and anything staff-only never leave the server through these functions.
 */
const LOW_STOCK_SHOWN = 5;

export interface MediaRow {
  id: string;
  storageKey: string;
  width: number | null;
  height: number | null;
  variants: unknown;
  blurDataUrl: string | null;
  alt: unknown;
}

export function mediaView(svc: Services, m: MediaRow | null | undefined, locale: Locale) {
  if (!m) return null;
  const variants = (Array.isArray(m.variants) ? m.variants : []) as { format: string; width: number; key: string }[];
  return {
    id: m.id,
    url: svc.storage.publicUrl(m.storageKey),
    width: m.width,
    height: m.height,
    blur: m.blurDataUrl,
    alt: pickText(m.alt as LocalizedText, locale),
    sources: variants.map((v) => ({ format: v.format, width: v.width, url: svc.storage.publicUrl(v.key) })),
  };
}

export const t = (v: unknown, locale: Locale) => pickText(v as LocalizedText, locale);

export const cardInclude = {
  category: { select: { slug: true, name: true, scene: true } },
  brand: { select: { slug: true, name: true } },
  media: { orderBy: { sortOrder: "asc" as const }, take: 2, include: { media: true } },
  variants: {
    where: { isActive: true },
    orderBy: [{ isDefault: "desc" as const }, { sortOrder: "asc" as const }],
    select: { id: true, toyVariant: true, priceMinor: true, compareAtMinor: true, stock: true, options: true, name: true, isDefault: true },
  },
};

type CardRow = Awaited<ReturnType<typeof loadCardRows>>[number];

async function loadCardRows(db: Db | Tx, ids: string[]) {
  return db.product.findMany({ where: { id: { in: ids }, status: "ACTIVE" }, include: cardInclude });
}

export function cardView(svc: Services, p: CardRow, locale: Locale) {
  const variants = p.variants;
  const def = variants[0];
  const prices = variants.map((v) => v.priceMinor);
  const stock = variants.reduce((n, v) => n + v.stock, 0);
  const image = p.media[0]?.media ? mediaView(svc, p.media[0].media, locale) : null;
  const hover = p.media[1]?.media ? mediaView(svc, p.media[1].media, locale) : null;
  const onSale = p.compareAtMinor != null && p.compareAtMinor > p.priceMinor;
  const fresh = p.isNew || (p.publishedAt != null && svc.now().getTime() - p.publishedAt.getTime() < 30 * 86_400_000);
  const badges: string[] = [];
  if (fresh) badges.push("new");
  if (onSale) badges.push("sale");
  if (p.salesCount >= 20) badges.push("bestseller");
  if (stock > 0 && stock <= LOW_STOCK_SHOWN) badges.push("few-left");
  return {
    id: p.id,
    slug: p.slug,
    name: t(p.name, locale),
    short: t(p.shortDescription, locale),
    category: p.category ? { slug: p.category.slug, name: t(p.category.name, locale), scene: p.category.scene } : null,
    brand: p.brand ? { slug: p.brand.slug, name: p.brand.name } : null,
    priceMinor: p.priceMinor,
    compareAtMinor: onSale ? p.compareAtMinor : null,
    priceFrom: new Set(prices).size > 1,
    inStock: p.inStock,
    fewLeft: stock > 0 && stock <= LOW_STOCK_SHOWN ? stock : null,
    age: { min: p.ageMinMonths, max: p.ageMaxMonths, label: ageLabel(p.ageMinMonths, p.ageMaxMonths, locale) },
    image,
    hoverImage: hover,
    /** A toy from the built-in 3D library: the storefront shows its poster and its model. */
    toy: toyRef(p.modelToyId, def?.toyVariant),
    hasModel: Boolean(p.modelToyId || p.modelMediaId),
    rating: p.ratingCount > 0 ? { avg: Math.round((p.ratingAvg ?? 0) * 10) / 10, count: p.ratingCount } : null,
    badges,
    defaultVariantId: def?.id ?? null,
    singleVariant: variants.length === 1,
    swatches: variants
      .map((v) => ({ id: v.id, color: ((v.options ?? {}) as { color?: string }).color ?? null, name: t(v.name, locale), toyVariant: v.toyVariant }))
      .filter((s) => s.color)
      .slice(0, 6),
  };
}

export type ProductCard = ReturnType<typeof cardView>;

/** Cards for these ids, in the same order (missing or hidden products are left out). */
export async function loadCards(svc: Services, ids: string[], locale: Locale): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  const rows = await loadCardRows(svc.db, ids);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is CardRow => Boolean(r)).map((r) => cardView(svc, r, locale));
}

/**
 * Keeps a product's stored price, sale price, stock flag and search words in step with its
 * variants. Called in the same transaction as every change to a product or its variants.
 */
export async function syncProduct(tx: Tx | Db, productId: string) {
  const p = await tx.product.findUnique({
    where: { id: productId },
    include: { variants: { where: { isActive: true } }, category: { select: { name: true } }, brand: { select: { name: true } } },
  });
  if (!p) return;
  const cheapest = [...p.variants].sort((a, b) => a.priceMinor - b.priceMinor)[0];
  const texts: string[] = [];
  for (const v of [p.name, p.shortDescription, p.category?.name]) if (v && typeof v === "object") texts.push(...Object.values(v as Record<string, string>));
  if (p.brand) texts.push(p.brand.name);
  texts.push(...p.tags);
  for (const k of p.interests) texts.push(...Object.values((INTERESTS as Record<string, LocalizedText>)[k] ?? {}));
  for (const k of p.skills) texts.push(...Object.values((SKILLS as Record<string, LocalizedText>)[k] ?? {}));
  for (const v of p.variants) {
    texts.push(v.sku);
    if (v.barcode) texts.push(v.barcode);
    if (v.name && typeof v.name === "object") texts.push(...Object.values(v.name as Record<string, string>));
  }
  const searchDoc = searchTokens(texts.join(" ")).join(" ").slice(0, 8000);
  await tx.product.update({
    where: { id: productId },
    data: {
      priceMinor: cheapest?.priceMinor ?? 0,
      compareAtMinor: cheapest?.compareAtMinor && cheapest.compareAtMinor > cheapest.priceMinor ? cheapest.compareAtMinor : null,
      inStock: p.variants.some((v) => v.stock > 0),
      searchDoc,
    },
  });
}
