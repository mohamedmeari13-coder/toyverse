import { normalizeText } from "./text";

/**
 * Reads the parts of a search that are not words to match: a child's age and a budget, in Arabic,
 * Hebrew or English ("لعمر 3 سنوات", "עד 100 ₪", "robot for a 5 year old under 150"). What is left
 * is searched as text. Each understood part is returned so the page can show it as a removable chip.
 */
export interface ToyQuery {
  text: string;
  ageMonths?: number;
  priceMaxMinor?: number;
  understood: ({ kind: "age"; months: number } | { kind: "price-max"; minor: number })[];
}

const NUM = String.raw`(\d{1,4}(?:\.\d{1,2})?)`;
const YEARS = String.raw`(?:years?|yrs?|y\.?o\.?|سنوات|سنين|سنة|سنه|عام|أعوام|اعوام|שנים|שנה|שנתיים)`;
const MONTHS = String.raw`(?:months?|mos?|شهور|اشهر|أشهر|شهر|חודשים|חודש)`;
const CURRENCY = String.raw`(?:₪|ils|nis|شيكل|شيقل|شواقل|ש"ח|שח|שקל|שקלים)`;

const AGE_PATTERNS: [RegExp, (n: number) => number][] = [
  [new RegExp(String.raw`(?:age|aged|for(?: a)?|عمر|لعمر|سن|لسن|גיל|לגיל|בן|בת|לבן|לבת)\s*${NUM}\s*${MONTHS}`, "u"), (n) => n],
  [new RegExp(String.raw`${NUM}\s*${MONTHS}(?:\s*old)?`, "u"), (n) => n],
  [new RegExp(String.raw`(?:age|aged|for(?: a)?|عمر|لعمر|سن|لسن|גיל|לגיל|בן|בת|לבן|לבת)\s*${NUM}(?:\s*${YEARS})?(?:\s*old)?`, "u"), (n) => n * 12],
  [new RegExp(String.raw`${NUM}\s*${YEARS}(?:\s*old)?`, "u"), (n) => n * 12],
];

const PRICE_PATTERNS: RegExp[] = [
  new RegExp(String.raw`(?:under|below|less than|up to|max|maximum|cheaper than|اقل من|أقل من|تحت|حتى|لغايه|לא יותר מ|פחות מ|עד)\s*-?\s*${CURRENCY}?\s*${NUM}\s*${CURRENCY}?`, "u"),
  new RegExp(String.raw`${NUM}\s*${CURRENCY}\s*(?:or less|max|وأقل|واقل|ומטה)`, "u"),
];

const WORDS: Record<string, number> = { سنتين: 24, "שנתיים": 24, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6 };

export function parseToyQuery(input: string): ToyQuery {
  let text = normalizeText(input);
  const understood: ToyQuery["understood"] = [];
  let ageMonths: number | undefined;
  let priceMaxMinor: number | undefined;

  for (const re of PRICE_PATTERNS) {
    const m = text.match(re);
    if (m) {
      priceMaxMinor = Math.round(Number(m[1]) * 100);
      understood.push({ kind: "price-max", minor: priceMaxMinor });
      text = text.replace(m[0], " ");
      break;
    }
  }
  for (const [re, toMonths] of AGE_PATTERNS) {
    const m = text.match(re);
    if (m) {
      const n = Number(m[1]);
      if (n > 0 && n <= 216) {
        ageMonths = Math.round(toMonths(n));
        if (ageMonths <= 216) {
          understood.push({ kind: "age", months: ageMonths });
          text = text.replace(m[0], " ");
          break;
        }
        ageMonths = undefined;
      }
    }
  }
  if (ageMonths === undefined) {
    for (const [w, v] of Object.entries(WORDS)) {
      const re = new RegExp(String.raw`(?:^|\s)(?:for(?: a)? |لعمر |לגיל )?${w}(?:\s*${YEARS})?(?:\s*old)?(?=\s|$)`, "u");
      if (v >= 24 ? re.test(text) : new RegExp(String.raw`${w}\s*${YEARS}`, "u").test(text)) {
        ageMonths = v >= 24 ? v : v * 12;
        understood.push({ kind: "age", months: ageMonths });
        text = text.replace(v >= 24 ? re : new RegExp(String.raw`${w}\s*${YEARS}(?:\s*old)?`, "u"), " ");
        break;
      }
    }
  }
  // Leftover joining words from the phrases above.
  text = text
    .replace(/(?:^|\s)(?:for|a|old|year|toys? for|ل|ال|עבור|ל)(?=\s|$)/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { text, ageMonths, priceMaxMinor, understood };
}
