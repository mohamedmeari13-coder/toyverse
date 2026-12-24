import { z } from "zod";
import { localizedText } from "./locales";
import { THEME_KEYS } from "./themes";

/**
 * Store settings edited in the merchant admin. Every key has a schema with safe defaults, so a new
 * store runs before anyone fills anything in. Figures that belong to the owner's business (delivery
 * prices, return window, cash-on-delivery limits) start switched off or at the legal minimum.
 */
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const optionalHex = z.union([hex, z.literal("")]).default("");

export const QUALITY_LEVELS = ["ultra", "high", "medium", "low"] as const;
export type QualityLevel = (typeof QUALITY_LEVELS)[number];

export const HOME_SECTION_TYPES = ["hero", "categories", "featured", "giftFinder", "playground", "newArrivals", "bundles", "bestSellers", "story", "trust", "newsletter"] as const;
export type HomeSectionType = (typeof HOME_SECTION_TYPES)[number];

const homeSection = z.object({
  type: z.enum(HOME_SECTION_TYPES),
  enabled: z.boolean().default(true),
  title: localizedText(120).default({}),
  subtitle: localizedText(300).default({}),
  /** For product rails: a collection slug or category slug to show. */
  source: z.string().max(80).default(""),
});
export type HomeSection = z.infer<typeof homeSection>;

export const DEFAULT_HOME: HomeSection[] = HOME_SECTION_TYPES.map((type) => ({ type, enabled: type !== "newsletter", title: {}, subtitle: {}, source: "" }));

const GIFT_WEIGHTS = { age: 3, budget: 2, interests: 3, skills: 2, setting: 1, occasion: 1, category: 2, rating: 0.5 };

export const SETTING_SCHEMAS = {
  store: z.object({
    name: localizedText(80).default({ en: "TOYVERSE", ar: "تويفيرس", he: "טויוורס" }),
    tagline: localizedText(160).default({
      en: "A whole toy universe, at your local toy shop.",
      ar: "عالم كامل من الألعاب في متجر الألعاب القريب منك.",
      he: "יקום שלם של צעצועים, בחנות הצעצועים השכונתית.",
    }),
    legalName: z.string().max(120).default(""),
    /** Company number (ח.פ.) or licensed dealer number (עוסק מורשה). */
    companyNumber: z.string().max(20).default(""),
    email: z.string().max(120).default(""),
    phone: z.string().max(30).default(""),
    /** WhatsApp Business number in any local spelling; used for wa.me links. */
    whatsapp: z.string().max(30).default(""),
    address: localizedText(200).default({}),
    city: localizedText(80).default({}),
    hours: localizedText(300).default({}),
    /** Map pin for local SEO (optional). */
    latitude: z.number().min(-90).max(90).nullable().default(null),
    longitude: z.number().min(-180).max(180).nullable().default(null),
    instagram: z.string().max(120).default(""),
    facebook: z.string().max(120).default(""),
    /** Shown as a ribbon while the catalogue holds demonstration data. */
    demoBanner: z.boolean().default(true),
  }),
  tax: z.object({
    /** Israeli VAT. 18% since 1 January 2025; change it here if the rate changes. Prices include it. */
    vatPercent: z.number().min(0).max(50).default(18),
  }),
  checkout: z.object({
    guestCheckout: z.boolean().default(true),
    pickup: z.boolean().default(true),
    delivery: z.boolean().default(true),
    cashOnDelivery: z.boolean().default(false),
    /** Extra charge for cash on delivery, in agorot. */
    codFeeMinor: z.number().int().min(0).default(0),
    /** Largest order accepted for cash on delivery (0 = no limit). */
    codMaxMinor: z.number().int().min(0).default(0),
    onlinePayment: z.boolean().default(true),
    /** Most card instalments offered on the payment page (1 = none). */
    maxInstallments: z.number().int().min(1).max(12).default(1),
    /** Let shoppers send their cart to the shop on WhatsApp instead of paying online. */
    whatsappOrdering: z.boolean().default(true),
    /** Minutes stock stays held for an unpaid online order. */
    holdMinutes: z.number().int().min(5).max(240).default(30),
    /** Days a customer may return an item (consumer law sets the minimum; the owner may give more). */
    returnDays: z.number().int().min(0).max(365).default(14),
    minOrderMinor: z.number().int().min(0).default(0),
    giftWrap: z.boolean().default(false),
    giftWrapMinor: z.number().int().min(0).default(0),
  }),
  theme: z.object({
    preset: z.enum(THEME_KEYS).default("magical"),
    /** Overrides of the preset's colours; empty keeps the preset's. */
    primary: optionalHex,
    accent: optionalHex,
    background: optionalHex,
    ink: optionalHex,
    /** Media id of an uploaded logo (shown instead of the store name). */
    logoMediaId: z.string().max(64).default(""),
    fontDisplay: z.enum(["preset", "playful", "chunky", "clean", "soft"]).default("preset"),
    radius: z.enum(["preset", "square", "soft", "round"]).default("preset"),
  }),
  experiences: z.object({
    /** The animated toy world at the top of the homepage. */
    hero3d: z.boolean().default(true),
    /** A miniature 3D world at the top of each built-in category. */
    categoryScenes: z.boolean().default(true),
    /** The physics playground (stack blocks, push cars, open gifts). */
    playground: z.boolean().default(true),
    /** 3D model viewer on product pages (photos are always shown too). */
    productViewer: z.boolean().default(true),
    /** Animated gift opening in the gift finder. */
    giftOpening: z.boolean().default(true),
    particles: z.boolean().default(true),
    /** Glow and post-processing effects on strong devices. */
    effects: z.boolean().default(true),
    /** The best quality any visitor gets, whatever their device. */
    maxQuality: z.enum(QUALITY_LEVELS).default("ultra"),
  }),
  home: z.object({ sections: z.array(homeSection).max(20).default(DEFAULT_HOME) }),
  giftFinder: z.object({
    weights: z
      .object({
        age: z.number().min(0).max(10).default(GIFT_WEIGHTS.age),
        budget: z.number().min(0).max(10).default(GIFT_WEIGHTS.budget),
        interests: z.number().min(0).max(10).default(GIFT_WEIGHTS.interests),
        skills: z.number().min(0).max(10).default(GIFT_WEIGHTS.skills),
        setting: z.number().min(0).max(10).default(GIFT_WEIGHTS.setting),
        occasion: z.number().min(0).max(10).default(GIFT_WEIGHTS.occasion),
        category: z.number().min(0).max(10).default(GIFT_WEIGHTS.category),
        rating: z.number().min(0).max(10).default(GIFT_WEIGHTS.rating),
      })
      .default(GIFT_WEIGHTS),
    /** Products the owner wants to recommend more or less often (product id → extra points). */
    boostProducts: z.record(z.string(), z.number().min(-10).max(10)).default({}),
    boostCategories: z.record(z.string(), z.number().min(-10).max(10)).default({}),
    excludeProducts: z.array(z.string()).max(500).default([]),
    hideOutOfStock: z.boolean().default(true),
    maxResults: z.number().int().min(1).max(24).default(6),
  }),
  notifications: z.object({
    ownerEmail: z.string().max(120).default(""),
    lowStockAlerts: z.boolean().default(true),
    /** Default "low" level for products without their own. */
    lowStockThreshold: z.number().int().min(0).max(1000).default(3),
    newOrderAlerts: z.boolean().default(true),
  }),
  seo: z.object({
    title: localizedText(80).default({}),
    description: localizedText(200).default({}),
  }),
  analytics: z.object({
    /** Cookie-free visit counts (no personal data, no third parties). */
    enabled: z.boolean().default(true),
  }),
  onboarding: z.object({ done: z.boolean().default(false) }),
};

export type SettingKey = keyof typeof SETTING_SCHEMAS;
export type SettingValue<K extends SettingKey> = z.infer<(typeof SETTING_SCHEMAS)[K]>;
export const SETTING_KEYS = Object.keys(SETTING_SCHEMAS) as SettingKey[];

export function isSettingKey(v: unknown): v is SettingKey {
  return typeof v === "string" && v in SETTING_SCHEMAS;
}

export function settingDefaults<K extends SettingKey>(key: K): SettingValue<K> {
  return SETTING_SCHEMAS[key].parse({}) as SettingValue<K>;
}

/** Settings anyone may read (the storefront needs them); the rest are staff-only. */
export const PUBLIC_SETTING_KEYS: SettingKey[] = ["store", "theme", "experiences", "home", "seo"];
