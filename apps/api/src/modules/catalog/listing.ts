import { ageBand, INTEREST_KEYS, normalizeText, parseToyQuery, pickText, SKILL_KEYS, wordForms, type LocalizedText, type Locale } from "@toyverse/shared";
import { z } from "zod";
import type { Services } from "../../lib/context";
import { Prisma } from "../../lib/db";
import type { Prisma as P } from "../../generated/prisma/client";
import { loadCards } from "./serialize";

/**
 * Catalogue listing: filters, sorting and search in one place, used by category pages, the search
 * page, the autocomplete and the gift finder's "see more". Search words are matched against the
 * product's search words in every language, with trigram similarity for typos ("dinasaur").
 */
const csv = (allowed?: readonly string[]) =>
  z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => (v === undefined ? [] : (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter((s) => s && (!allowed || allowed.includes(s)))));

export const SORTS = ["featured", "newest", "price_asc", "price_desc", "bestselling", "rating", "relevance"] as const;

export const listingQuery = z.object({
  q: z.string().max(200).optional(),
  category: z.string().max(80).optional(),
  brand: csv(),
  age: z.string().max(8).optional(),
  ageMonths: z.coerce.number().int().min(0).max(216).optional(),
  priceMin: z.coerce.number().int().min(0).optional(),
  priceMax: z.coerce.number().int().min(0).optional(),
  interests: csv(INTEREST_KEYS),
  skills: csv(SKILL_KEYS),
  setting: z.enum(["indoor", "outdoor"]).optional(),
  inStock: z.enum(["1", "0", "true", "false"]).optional().transform((v) => v === "1" || v === "true"),
  onSale: z.enum(["1", "0", "true", "false"]).optional().transform((v) => v === "1" || v === "true"),
  isNew: z.enum(["1", "0", "true", "false"]).optional().transform((v) => v === "1" || v === "true"),
  has3d: z.enum(["1", "0", "true", "false"]).optional().transform((v) => v === "1" || v === "true"),
  sort: z.enum(SORTS).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});
export type ListingQuery = z.infer<typeof listingQuery>;

/** Ids of products whose words match every search word (or, if any is true, any word), best first. */
async function matchWords(svc: Services, words: string[], any = false): Promise<{ id: string; score: number }[]> {
  if (words.length === 0) return [];
  const conds = words.map((w) => {
    const forms = wordForms(w);
    const like = forms.map((f) => Prisma.sql`p."searchDoc" LIKE ${"%" + f + "%"}`);
    // Short words must match exactly; longer ones also by similarity (typos).
    const fuzzy = w.length >= 4 ? [Prisma.sql`word_similarity(${w}, p."searchDoc") >= 0.5`] : [];
    return Prisma.sql`(${Prisma.join([...like, ...fuzzy], " OR ")})`;
  });
  // The words also match category names and tags, so a toy whose own name has the word ranks first
  // ("dino" finds the dinosaurs before the duck in "Dinosaurs & Animals").
  const score = Prisma.join(
    words.map((w) => {
      const inName = wordForms(w).map((f) => Prisma.sql`lower(p."name"::text) LIKE ${"%" + f + "%"}`);
      return Prisma.sql`word_similarity(${w}, p."searchDoc") + (CASE WHEN ${Prisma.join(inName, " OR ")} THEN 1 ELSE 0 END)`;
    }),
    " + ",
  );
  return svc.db.$queryRaw<{ id: string; score: number }[]>`
    SELECT p."id", (${score})::float AS score FROM "Product" p
    WHERE p."status" = 'ACTIVE' AND (${Prisma.join(conds, any ? " OR " : " AND ")})
    ORDER BY score DESC, p."salesCount" DESC
    LIMIT 500`;
}

export async function findProducts(svc: Services, input: ListingQuery, locale: Locale) {
  const parsed = input.q ? parseToyQuery(input.q) : null;
  const words = parsed?.text ? normalizeText(parsed.text).split(" ").filter((w) => w.length >= 2).slice(0, 8) : [];
  const ageMonths = input.ageMonths ?? parsed?.ageMonths;
  const priceMax = input.priceMax ?? parsed?.priceMaxMinor;

  let matched: { id: string; score: number }[] | null = null;
  let relaxed = false;
  if (words.length) {
    matched = await matchWords(svc, words);
    if (matched.length === 0 && words.length > 1) {
      matched = await matchWords(svc, words, true);
      relaxed = matched.length > 0;
    }
  }

  const and: P.ProductWhereInput[] = [{ status: "ACTIVE" }];
  if (matched) and.push({ id: { in: matched.map((m) => m.id) } });
  if (input.category) and.push({ category: { OR: [{ slug: input.category }, { parent: { slug: input.category } }] } });
  if (input.brand.length) and.push({ brand: { slug: { in: input.brand } } });
  const band = input.age ? ageBand(input.age) : undefined;
  if (band) and.push({ ageMinMonths: { lte: band.min } }, { OR: [{ ageMaxMonths: null }, { ageMaxMonths: { gte: band.min } }] });
  if (ageMonths !== undefined) and.push({ ageMinMonths: { lte: ageMonths } }, { OR: [{ ageMaxMonths: null }, { ageMaxMonths: { gte: ageMonths } }] });
  if (input.priceMin !== undefined) and.push({ priceMinor: { gte: input.priceMin } });
  if (priceMax !== undefined) and.push({ priceMinor: { lte: priceMax } });
  if (input.interests.length) and.push({ interests: { hasSome: input.interests } });
  if (input.skills.length) and.push({ skills: { hasSome: input.skills } });
  if (input.setting) and.push({ settingOfUse: { in: [input.setting, "both"] } });
  if (input.inStock) and.push({ inStock: true });
  if (input.onSale) and.push({ compareAtMinor: { not: null } });
  if (input.isNew) and.push({ OR: [{ isNew: true }, { publishedAt: { gte: new Date(svc.now().getTime() - 30 * 86_400_000) } }] });
  if (input.has3d) and.push({ OR: [{ modelToyId: { not: null } }, { modelMediaId: { not: null } }] });
  const where: P.ProductWhereInput = { AND: and };

  const sort = input.sort ?? (matched ? "relevance" : "featured");
  const orderBy: P.ProductOrderByWithRelationInput[] =
    sort === "newest"
      ? [{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }]
      : sort === "price_asc"
        ? [{ priceMinor: "asc" }]
        : sort === "price_desc"
          ? [{ priceMinor: "desc" }]
          : sort === "bestselling"
            ? [{ salesCount: "desc" }]
            : sort === "rating"
              ? [{ ratingAvg: { sort: "desc", nulls: "last" } }, { ratingCount: "desc" }]
              : [{ inStock: "desc" }, { isFeatured: "desc" }, { salesCount: "desc" }, { createdAt: "desc" }];

  const total = await svc.db.product.count({ where });
  let ids: string[];
  if (sort === "relevance" && matched) {
    // Keep the search order, but only for products that pass the filters.
    const allowed = new Set((await svc.db.product.findMany({ where, select: { id: true } })).map((r) => r.id));
    ids = matched.map((m) => m.id).filter((id) => allowed.has(id));
    ids = ids.slice((input.page - 1) * input.pageSize, input.page * input.pageSize);
  } else {
    ids = (await svc.db.product.findMany({ where, orderBy: [...orderBy, { id: "asc" }], skip: (input.page - 1) * input.pageSize, take: input.pageSize, select: { id: true } })).map((r) => r.id);
  }
  const products = await loadCards(svc, ids, locale);

  // Facets over the whole result set (light rows only).
  const light = await svc.db.product.findMany({ where, select: { priceMinor: true, interests: true, brand: { select: { slug: true, name: true } } }, take: 2000 });
  const interestCount = new Map<string, number>();
  const brandCount = new Map<string, { slug: string; name: string; count: number }>();
  let lo = Infinity;
  let hi = 0;
  for (const p of light) {
    for (const i of p.interests) interestCount.set(i, (interestCount.get(i) ?? 0) + 1);
    if (p.brand) brandCount.set(p.brand.slug, { ...p.brand, count: (brandCount.get(p.brand.slug)?.count ?? 0) + 1 });
    lo = Math.min(lo, p.priceMinor);
    hi = Math.max(hi, p.priceMinor);
  }

  if (input.q && input.page === 1) {
    void svc.db.searchLog.create({ data: { query: input.q.slice(0, 200), results: total, locale } }).catch(() => undefined);
  }
  return {
    total,
    page: input.page,
    pageSize: input.pageSize,
    pages: Math.max(1, Math.ceil(total / input.pageSize)),
    sort,
    relaxed,
    understood: parsed?.understood ?? [],
    products,
    facets: {
      interests: [...interestCount].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count),
      brands: [...brandCount.values()].sort((a, b) => b.count - a.count),
      price: light.length ? { min: lo, max: hi } : null,
    },
  };
}

/** Autocomplete while typing: a few products and matching categories. */
export async function suggest(svc: Services, q: string, locale: Locale) {
  const raw = q.trim().slice(0, 100);
  if (raw.length < 2) return { products: [], categories: [], understood: [] };
  const [result, cats] = await Promise.all([
    findProducts(svc, { ...listingQuery.parse({}), q: raw, pageSize: 6 }, locale),
    svc.db.category.findMany({ where: { isVisible: true }, select: { slug: true, name: true, scene: true, iconToy: true } }),
  ]);
  const norm = normalizeText(raw);
  const starts = (text: string) => normalizeText(text).split(" ").some((w) => w.startsWith(norm) || wordForms(w).some((f) => f.startsWith(norm)));
  return {
    products: result.products.map((p) => ({ slug: p.slug, name: p.name, priceMinor: p.priceMinor, image: p.image, toy: p.toy, category: p.category })),
    categories: cats
      .filter((c) => Object.values(c.name as LocalizedText).some((n) => n && starts(n)))
      .slice(0, 4)
      .map((c) => ({ slug: c.slug, name: pickText(c.name as LocalizedText, locale), iconToy: c.iconToy })),
    understood: result.understood,
    total: result.total,
  };
}
