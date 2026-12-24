/** The shop's listing filters as they appear in the page address (prices in shekels), and as the API wants them. */
export type SearchParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? v.split(",") : []).map((s) => s.trim()).filter(Boolean);

export interface Filters {
  q: string;
  age: string;
  min: string;
  max: string;
  interests: string[];
  brand: string[];
  inStock: boolean;
  onSale: boolean;
  has3d: boolean;
  sort: string;
  page: number;
}

export function readFilters(sp: SearchParams): Filters {
  const page = Math.max(1, Math.min(500, Number(one(sp.page)) || 1));
  return {
    q: one(sp.q).slice(0, 200),
    age: one(sp.age).slice(0, 8),
    min: one(sp.min).replace(/[^\d]/g, "").slice(0, 6),
    max: one(sp.max).replace(/[^\d]/g, "").slice(0, 6),
    interests: many(sp.interests).slice(0, 14),
    brand: many(sp.brand).slice(0, 10),
    inStock: one(sp.inStock) === "1",
    onSale: one(sp.onSale) === "1",
    has3d: one(sp.has3d) === "1",
    sort: one(sp.sort).slice(0, 20),
    page,
  };
}

export function apiQuery(f: Filters, extra: Record<string, string | undefined> = {}) {
  return {
    q: f.q || undefined,
    age: f.age || undefined,
    priceMin: f.min ? Number(f.min) * 100 : undefined,
    priceMax: f.max ? Number(f.max) * 100 : undefined,
    interests: f.interests.join(",") || undefined,
    brand: f.brand.join(",") || undefined,
    inStock: f.inStock ? "1" : undefined,
    onSale: f.onSale ? "1" : undefined,
    has3d: f.has3d ? "1" : undefined,
    sort: f.sort || undefined,
    page: f.page,
    pageSize: 24,
    ...extra,
  };
}

/** The address of the same listing with some filters changed (page resets unless given). */
export function listingHref(base: string, f: Filters, change: Partial<Filters> = {}): string {
  const n = { ...f, page: 1, ...change };
  const p = new URLSearchParams();
  if (n.q) p.set("q", n.q);
  if (n.age) p.set("age", n.age);
  if (n.min) p.set("min", n.min);
  if (n.max) p.set("max", n.max);
  for (const i of n.interests) p.append("interests", i);
  for (const b of n.brand) p.append("brand", b);
  if (n.inStock) p.set("inStock", "1");
  if (n.onSale) p.set("onSale", "1");
  if (n.has3d) p.set("has3d", "1");
  if (n.sort) p.set("sort", n.sort);
  if (n.page > 1) p.set("page", String(n.page));
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

export const activeCount = (f: Filters) => [f.age, f.min, f.max, f.inStock, f.onSale, f.has3d].filter(Boolean).length + f.interests.length + f.brand.length;
