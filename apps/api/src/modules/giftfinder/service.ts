import { INTERESTS, OCCASIONS, recommendGifts, SKILLS, pickText, type GiftQuery, type GiftReason, type Locale, type LocalizedText } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { getSetting } from "../../lib/settings";
import { bumpMetric } from "../analytics/service";
import { loadCards } from "../catalog/serialize";

/** Explains each reason in the shopper's language ("Loves space", "Fits your budget"). */
function reasonText(r: GiftReason, locale: Locale): string {
  const T: Record<string, Record<Locale, string>> = {
    age: { en: "Right for this age", ar: "مناسبة لهذا العمر", he: "מתאים לגיל" },
    budget: { en: "Fits your budget", ar: "ضمن ميزانيتك", he: "מתאים לתקציב" },
    setting: { en: "Fits where they play", ar: "تناسب مكان اللعب", he: "מתאים למקום המשחק" },
    occasion: { en: "Great for the occasion", ar: "رائعة للمناسبة", he: "מושלם לאירוע" },
    category: { en: "From the shelf you chose", ar: "من القسم الذي اخترته", he: "מהמדף שבחרת" },
    "top-rated": { en: "Top rated by families", ar: "الأعلى تقييماً من العائلات", he: "מדורג גבוה על ידי משפחות" },
    "shop-pick": { en: "Our shop's pick", ar: "اختيار متجرنا", he: "הבחירה של החנות" },
  };
  if (r.kind === "interest") return { en: `Loves ${pickText(INTERESTS[r.key as keyof typeof INTERESTS], "en").toLowerCase()}`, ar: `يحب ${pickText(INTERESTS[r.key as keyof typeof INTERESTS], "ar")}`, he: `אוהב/ת ${pickText(INTERESTS[r.key as keyof typeof INTERESTS], "he")}` }[locale];
  if (r.kind === "skill") return { en: `Builds ${pickText(SKILLS[r.key as keyof typeof SKILLS], "en").toLowerCase()}`, ar: `تنمّي ${pickText(SKILLS[r.key as keyof typeof SKILLS], "ar")}`, he: `מפתח ${pickText(SKILLS[r.key as keyof typeof SKILLS], "he")}` }[locale];
  return T[r.kind]?.[locale] ?? r.kind;
}

export async function findGifts(svc: Services, q: GiftQuery, locale: Locale) {
  const cfg = await getSetting(svc.db, "giftFinder");
  const rows = await svc.db.product.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, priceMinor: true, ageMinMonths: true, ageMaxMonths: true, interests: true, skills: true, settingOfUse: true, occasions: true, categoryId: true, inStock: true, ratingAvg: true, ratingCount: true, safety: true, category: { select: { slug: true } } },
    take: 3000,
  });
  const categoryId = q.categoryId ? (rows.find((r) => r.category?.slug === q.categoryId)?.categoryId ?? q.categoryId) : undefined;
  const ranked = recommendGifts(
    { ...q, categoryId },
    rows.map((r) => ({
      id: r.id,
      priceMinor: r.priceMinor,
      ageMinMonths: r.ageMinMonths,
      ageMaxMonths: r.ageMaxMonths,
      interests: r.interests,
      skills: r.skills,
      setting: r.settingOfUse as "indoor" | "outdoor" | "both",
      occasions: r.occasions,
      categoryId: r.categoryId,
      inStock: r.inStock,
      rating: r.ratingCount >= 3 ? r.ratingAvg : null,
      safety: r.safety,
    })),
    cfg,
  );
  const cards = await loadCards(svc, ranked.map((g) => g.id), locale);
  void bumpMetric(svc, "gift_finder", q.age ?? "any");
  const occasion = q.occasion ? pickText(OCCASIONS[q.occasion] as LocalizedText, locale) : null;
  return {
    occasion,
    results: cards.map((card) => {
      const g = ranked.find((x) => x.id === card.id)!;
      return { product: card, score: g.score, match: Math.round(Math.min(1, g.score) * 100), reasons: g.reasons.slice(0, 4).map((r) => reasonText(r, locale)) };
    }),
  };
}
