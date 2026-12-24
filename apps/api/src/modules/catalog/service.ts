import { INTERESTS, MATERIALS, OCCASIONS, SAFETY_WARNINGS, SKILLS, pickText, type Locale, type LocalizedText } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { notFound } from "../../lib/errors";
import { getSetting } from "../../lib/settings";
import { cardInclude, cardView, loadCards, mediaView, t } from "./serialize";
import { toyRef } from "../../lib/toys";

const label = (map: Record<string, LocalizedText>, key: string, locale: Locale) => ({ key, label: pickText(map[key], locale) || key });

/** Categories with product counts, in shelf order. */
export async function categories(svc: Services, locale: Locale) {
  const rows = await svc.db.category.findMany({
    where: { isVisible: true },
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    include: { image: true, _count: { select: { products: { where: { status: "ACTIVE" } } } } },
  });
  return rows.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: t(c.name, locale),
    description: t(c.description, locale),
    scene: c.scene,
    iconToy: c.iconToy,
    icon: toyRef(c.iconToy, null),
    color: c.color,
    image: mediaView(svc, c.image, locale),
    parent: c.parentId,
    count: c._count.products,
  }));
}

export async function categoryBySlug(svc: Services, slug: string, locale: Locale) {
  const c = await svc.db.category.findUnique({ where: { slug }, include: { image: true, children: { where: { isVisible: true }, orderBy: { sortOrder: "asc" } } } });
  if (!c || !c.isVisible) throw notFound("category_not_found", "This category does not exist");
  const seo = (c.seo ?? {}) as { title?: LocalizedText; description?: LocalizedText };
  return {
    id: c.id,
    slug: c.slug,
    name: t(c.name, locale),
    description: t(c.description, locale),
    scene: c.scene,
    iconToy: c.iconToy,
    icon: toyRef(c.iconToy, null),
    color: c.color,
    image: mediaView(svc, c.image, locale),
    children: c.children.map((k) => ({ slug: k.slug, name: t(k.name, locale), iconToy: k.iconToy, icon: toyRef(k.iconToy, null) })),
    seo: { title: pickText(seo.title, locale) || t(c.name, locale), description: pickText(seo.description, locale) || t(c.description, locale) },
  };
}

/** Everything the product page needs. Hidden and draft products are not found. */
export async function productDetail(svc: Services, slug: string, locale: Locale) {
  const p = await svc.db.product.findUnique({
    where: { slug },
    include: {
      ...cardInclude,
      category: { select: { id: true, slug: true, name: true, scene: true, parent: { select: { slug: true, name: true } } } },
      media: { orderBy: { sortOrder: "asc" }, include: { media: true } },
      modelMedia: true,
      variants: { where: { isActive: true }, orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }], include: { modelMedia: true } },
      relations: { orderBy: { sortOrder: "asc" }, select: { relatedId: true, kind: true } },
    },
  });
  if (!p || p.status !== "ACTIVE") throw notFound("product_not_found", "This toy is not available");
  const card = cardView(svc, p as never, locale);
  const checkout = await getSetting(svc.db, "checkout");

  // Related: chosen by staff first, then same category and overlapping interests.
  const chosen = p.relations.filter((r) => r.kind === "RELATED").map((r) => r.relatedId);
  const accessories = p.relations.filter((r) => r.kind === "ACCESSORY").map((r) => r.relatedId);
  let related = chosen;
  if (related.length < 8) {
    const more = await svc.db.product.findMany({
      where: { status: "ACTIVE", id: { notIn: [p.id, ...chosen] }, OR: [{ categoryId: p.categoryId }, { interests: { hasSome: p.interests.length ? p.interests : ["-"] } }] },
      orderBy: [{ inStock: "desc" }, { salesCount: "desc" }],
      take: 8 - related.length,
      select: { id: true },
    });
    related = [...related, ...more.map((m) => m.id)];
  }
  // Bought together: other products in the same orders, most often first.
  const together = await svc.db.$queryRaw<{ productId: string }[]>`
    SELECT b."productId" FROM "OrderItem" a JOIN "OrderItem" b ON a."orderId" = b."orderId" AND b."productId" <> a."productId"
    JOIN "Product" p ON p."id" = b."productId" AND p."status" = 'ACTIVE'
    WHERE a."productId" = ${p.id} GROUP BY b."productId" ORDER BY count(*) DESC LIMIT 4`;

  const reviews = await svc.db.review.findMany({ where: { productId: p.id, status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 10 });
  const histogram = await svc.db.review.groupBy({ by: ["rating"], where: { productId: p.id, status: "APPROVED" }, _count: true });
  const seo = (p.seo ?? {}) as { title?: LocalizedText; description?: LocalizedText };
  const viewer = (p.viewer ?? {}) as { autoRotate?: boolean; background?: string; hotspots?: { part: string; label: LocalizedText }[] };

  return {
    ...card,
    description: t(p.description, locale),
    breadcrumbs: [
      ...(p.category?.parent ? [{ slug: p.category.parent.slug, name: t(p.category.parent.name, locale) }] : []),
      ...(p.category ? [{ slug: p.category.slug, name: t(p.category.name, locale) }] : []),
    ],
    interests: p.interests.map((k) => label(INTERESTS, k, locale)),
    skills: p.skills.map((k) => label(SKILLS, k, locale)),
    occasions: p.occasions.map((k) => label(OCCASIONS, k, locale)),
    materials: p.materials.map((k) => label(MATERIALS, k, locale)),
    safety: p.safety.map((k) => label(SAFETY_WARNINGS, k, locale)),
    settingOfUse: p.settingOfUse,
    dimensions: p.widthCm || p.heightCm || p.depthCm ? { widthCm: p.widthCm, heightCm: p.heightCm, depthCm: p.depthCm } : null,
    weightGrams: p.weightGrams,
    pieces: p.pieces,
    giftWrap: checkout.giftWrap && p.giftWrapAvailable ? { priceMinor: checkout.giftWrapMinor } : null,
    returnDays: checkout.returnDays,
    media: p.media.map((m) => ({ ...mediaView(svc, m.media, locale)!, variantId: m.variantId })),
    model: {
      /** "library": a toy from the built-in 3D library (files under /models); "upload": the shop's own GLB. */
      kind: p.modelMediaId ? "upload" : p.modelToyId ? "library" : null,
      toyId: p.modelToyId,
      url: p.modelMedia ? svc.storage.publicUrl(p.modelMedia.storageKey) : null,
      meta: p.modelMedia?.meta ?? null,
      ar: p.arEnabled,
      autoRotate: viewer.autoRotate ?? true,
      background: viewer.background ?? null,
      hotspots: (viewer.hotspots ?? []).map((h) => ({ part: h.part, label: pickText(h.label, locale) })),
    },
    variants: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      name: t(v.name, locale),
      options: v.options,
      toyVariant: v.toyVariant,
      priceMinor: v.priceMinor,
      compareAtMinor: v.compareAtMinor && v.compareAtMinor > v.priceMinor ? v.compareAtMinor : null,
      inStock: v.stock > 0,
      fewLeft: v.stock > 0 && v.stock <= 5 ? v.stock : null,
      modelUrl: v.modelMedia ? svc.storage.publicUrl(v.modelMedia.storageKey) : null,
      isDefault: v.isDefault,
    })),
    reviews: {
      avg: p.ratingAvg,
      count: p.ratingCount,
      histogram: [5, 4, 3, 2, 1].map((r) => ({ rating: r, count: histogram.find((h) => h.rating === r)?._count ?? 0 })),
      items: reviews.map((r) => ({ id: r.id, name: r.name, rating: r.rating, title: r.title, body: r.body, verified: r.verified, createdAt: r.createdAt })),
    },
    related: await loadCards(svc, related, locale),
    accessories: await loadCards(svc, accessories, locale),
    boughtTogether: await loadCards(svc, together.map((r) => r.productId), locale),
    seo: { title: pickText(seo.title, locale) || card.name, description: pickText(seo.description, locale) || card.short },
    updatedAt: p.updatedAt,
  };
}

export async function bundles(svc: Services, locale: Locale) {
  const rows = await svc.db.bundle.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    include: { image: true, items: { include: { variant: { include: { product: { select: { slug: true, name: true, modelToyId: true, status: true } } } } } } },
  });
  return rows
    .filter((b) => b.items.length > 0 && b.items.every((i) => i.variant.isActive && i.variant.product.status === "ACTIVE"))
    .map((b) => {
      const worth = b.items.reduce((n, i) => n + i.variant.priceMinor * i.quantity, 0);
      return {
        id: b.id,
        slug: b.slug,
        name: t(b.name, locale),
        description: t(b.description, locale),
        priceMinor: b.priceMinor,
        worthMinor: worth,
        savingMinor: Math.max(0, worth - b.priceMinor),
        image: mediaView(svc, b.image, locale),
        inStock: b.items.every((i) => i.variant.stock >= i.quantity),
        items: b.items.map((i) => ({ quantity: i.quantity, slug: i.variant.product.slug, name: t(i.variant.product.name, locale), toy: toyRef(i.variant.product.modelToyId, i.variant.toyVariant) })),
      };
    });
}

/** The homepage in one request: sections as the owner arranged them, with their products. */
export async function home(svc: Services, locale: Locale) {
  const [homeCfg, experiences] = await Promise.all([getSetting(svc.db, "home"), getSetting(svc.db, "experiences")]);
  const active = { status: "ACTIVE" as const };
  const ids = async (orderBy: object, where: object = {}, take = 12) =>
    (await svc.db.product.findMany({ where: { ...active, ...where }, orderBy: orderBy as never, take, select: { id: true } })).map((r) => r.id);
  const sections = [];
  for (const s of homeCfg.sections) {
    if (!s.enabled) continue;
    const base = { type: s.type, title: pickText(s.title, locale), subtitle: pickText(s.subtitle, locale) };
    if (s.type === "featured") sections.push({ ...base, products: await loadCards(svc, await ids([{ isFeatured: "desc" }, { salesCount: "desc" }], s.source ? { category: { slug: s.source } } : { isFeatured: true }), locale) });
    else if (s.type === "newArrivals") sections.push({ ...base, products: await loadCards(svc, await ids([{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }]), locale) });
    else if (s.type === "bestSellers") sections.push({ ...base, products: await loadCards(svc, await ids([{ salesCount: "desc" }]), locale) });
    else if (s.type === "categories") sections.push({ ...base, categories: await categories(svc, locale) });
    else if (s.type === "bundles") {
      const b = await bundles(svc, locale);
      if (b.length) sections.push({ ...base, bundles: b });
    } else if (s.type === "playground" && !experiences.playground) continue;
    else sections.push(base);
  }
  return { sections };
}
