import { ageBand, type AgeBandKey, type Interest, type Occasion, type SettingOfUse, type Skill } from "./catalog";

/**
 * The gift finder: a transparent weighted score over product attributes, with hard safety rules
 * first. No personal data about the child is needed or stored: only an age band, a budget and
 * what they like.
 */
export interface GiftQuery {
  age?: AgeBandKey;
  budgetMinMinor?: number;
  budgetMaxMinor?: number;
  interests?: Interest[];
  skills?: Skill[];
  setting?: "indoor" | "outdoor" | "any";
  occasion?: Occasion;
  categoryId?: string;
}

export interface GiftCandidate {
  id: string;
  priceMinor: number;
  ageMinMonths: number;
  ageMaxMonths: number | null;
  interests: string[];
  skills: string[];
  setting: SettingOfUse;
  occasions: string[];
  categoryId: string | null;
  inStock: boolean;
  rating: number | null;
  safety: string[];
}

export interface GiftRules {
  weights: { age: number; budget: number; interests: number; skills: number; setting: number; occasion: number; category: number; rating: number };
  boostProducts: Record<string, number>;
  boostCategories: Record<string, number>;
  excludeProducts: string[];
  hideOutOfStock: boolean;
  maxResults: number;
}

export type GiftReason =
  | { kind: "age" }
  | { kind: "budget" }
  | { kind: "interest"; key: string }
  | { kind: "skill"; key: string }
  | { kind: "setting" }
  | { kind: "occasion" }
  | { kind: "category" }
  | { kind: "top-rated" }
  | { kind: "shop-pick" };

export type GiftExclusion = "excluded" | "out-of-stock" | "too-young" | "small-parts" | "over-budget" | "not-for-newborn";

export interface GiftScore {
  id: string;
  score: number;
  reasons: GiftReason[];
}

const overlap = (want: string[] | undefined, have: string[]) => {
  if (!want?.length) return { share: 0.5, hits: [] as string[] };
  const hits = want.filter((w) => have.includes(w));
  return { share: hits.length / want.length, hits };
};

export function scoreGift(q: GiftQuery, p: GiftCandidate, rules: GiftRules): GiftScore | { id: string; excluded: GiftExclusion } {
  const w = rules.weights;
  if (rules.excludeProducts.includes(p.id)) return { id: p.id, excluded: "excluded" };
  if (rules.hideOutOfStock && !p.inStock) return { id: p.id, excluded: "out-of-stock" };
  const band = q.age ? ageBand(q.age) : undefined;
  if (band) {
    // Safety first: never suggest a toy meant for older children (every child in the band must be
    // old enough for it), nor small parts under three.
    if (band.min < p.ageMinMonths) return { id: p.id, excluded: "too-young" };
    if (band.min < 36 && p.safety.includes("small-parts")) return { id: p.id, excluded: "small-parts" };
  }
  if (q.occasion === "newborn" && p.ageMinMonths > 12) return { id: p.id, excluded: "not-for-newborn" };
  if (q.budgetMaxMinor && p.priceMinor > q.budgetMaxMinor * 1.1) return { id: p.id, excluded: "over-budget" };

  const reasons: GiftReason[] = [];
  let score = 0;
  let max = 0;
  const add = (weight: number, value: number) => {
    score += weight * value;
    max += weight;
  };

  if (band) {
    const fits = band.min < (p.ageMaxMonths ?? 1200);
    const value = fits ? 1 : Math.max(0, 1 - (band.min - (p.ageMaxMonths ?? 1200)) / 36);
    add(w.age, value);
    if (fits) reasons.push({ kind: "age" });
  }
  if (q.budgetMaxMinor || q.budgetMinMinor) {
    const lo = q.budgetMinMinor ?? 0;
    const hi = q.budgetMaxMinor ?? Infinity;
    let value: number;
    if (p.priceMinor < lo) value = 0.6;
    else if (p.priceMinor <= hi) value = Number.isFinite(hi) ? 0.75 + 0.25 * (p.priceMinor / hi) : 1;
    else value = 0.3;
    add(w.budget, value);
    if (p.priceMinor >= lo && p.priceMinor <= hi) reasons.push({ kind: "budget" });
  }
  const ints = overlap(q.interests, p.interests);
  add(w.interests, ints.share);
  for (const k of ints.hits) reasons.push({ kind: "interest", key: k });
  const sk = overlap(q.skills, p.skills);
  add(w.skills, sk.share);
  for (const k of sk.hits) reasons.push({ kind: "skill", key: k });
  if (q.setting && q.setting !== "any") {
    const value = p.setting === q.setting ? 1 : p.setting === "both" ? 0.8 : 0;
    add(w.setting, value);
    if (value > 0) reasons.push({ kind: "setting" });
  }
  if (q.occasion) {
    const value = p.occasions.includes(q.occasion) ? 1 : 0.3;
    add(w.occasion, value);
    if (value === 1) reasons.push({ kind: "occasion" });
  }
  if (q.categoryId) {
    const value = p.categoryId === q.categoryId ? 1 : 0;
    add(w.category, value);
    if (value) reasons.push({ kind: "category" });
  }
  const rating = p.rating == null ? 0.5 : Math.min(1, Math.max(0, (p.rating - 3) / 2));
  add(w.rating, rating);
  if (p.rating != null && p.rating >= 4.5) reasons.push({ kind: "top-rated" });

  const boost = (rules.boostProducts[p.id] ?? 0) + (p.categoryId ? (rules.boostCategories[p.categoryId] ?? 0) : 0);
  if (boost > 0) reasons.push({ kind: "shop-pick" });
  const normalised = max > 0 ? score / max : 0.5;
  // Boosts run from -10 to 10; a full boost moves a toy by two thirds of the whole scale, enough to
  // lift a shop pick above a perfect match.
  return { id: p.id, score: Math.round((normalised + boost / 15) * 1000) / 1000, reasons };
}

export function recommendGifts(q: GiftQuery, candidates: GiftCandidate[], rules: GiftRules): GiftScore[] {
  const scored: GiftScore[] = [];
  for (const c of candidates) {
    const r = scoreGift(q, c, rules);
    if ("excluded" in r) continue;
    scored.push(r);
  }
  // Ties go to the cheaper toy, then to a stable id order.
  const price = new Map(candidates.map((c) => [c.id, c.priceMinor]));
  scored.sort((a, b) => b.score - a.score || (price.get(a.id)! - price.get(b.id)!) || a.id.localeCompare(b.id));
  return scored.slice(0, rules.maxResults);
}
