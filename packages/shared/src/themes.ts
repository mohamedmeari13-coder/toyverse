import type { LocalizedText } from "./locales";

/**
 * The eight looks a shop can choose in the admin. Each one sets the page colours, the fonts, the
 * corner shapes, and how the 3D world looks and moves: sky, light, ground, the toy palette, the
 * kind of particles and how lively the animation is. Owners can still override the main colours.
 */
export const THEME_KEYS = ["magical", "montessori", "space", "dino", "candy", "city", "edu", "pastel"] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];

export type FontSet = "playful" | "chunky" | "clean" | "soft";
export type ParticleKind = "confetti" | "stars" | "leaves" | "bubbles" | "sprinkles" | "sparkles";

export interface ThemePreset {
  key: ThemeKey;
  name: LocalizedText;
  description: LocalizedText;
  colors: {
    /** Page background */
    bg: string;
    /** Cards and panels */
    surface: string;
    /** Second surface (bands, chips) */
    surface2: string;
    ink: string;
    muted: string;
    line: string;
    /** Main buttons and links */
    primary: string;
    primaryInk: string;
    /** Highlights, badges, sale prices */
    accent: string;
    accentInk: string;
    /** A third colour for decoration */
    pop: string;
  };
  font: FontSet;
  /** Corner radius of cards and buttons, in px. */
  radius: number;
  /** How buttons and cards look: soft shadows, flat colour, or chunky "toy plastic" edges. */
  surfaceStyle: "soft" | "flat" | "plastic";
  scene: {
    skyTop: string;
    skyBottom: string;
    fog: string;
    ground: string;
    groundAlt: string;
    sun: string;
    sunIntensity: number;
    hemiSky: string;
    hemiGround: string;
    /** Colours given to toys' main slots in scenes. */
    palette: string[];
    particles: ParticleKind;
    /** 1 = normal. Lower is calmer (baby boutique), higher is livelier (candy). */
    tempo: number;
    /** How high things bounce and float. */
    bounce: number;
    /** Library toys used as floating decoration in this theme. */
    decor: string[];
    /** Night look: stars come out and lights glow. */
    night?: boolean;
  };
}

const L = (en: string, ar: string, he: string): LocalizedText => ({ en, ar, he });

export const THEMES: Record<ThemeKey, ThemePreset> = {
  magical: {
    key: "magical",
    name: L("Magical Toy Universe", "عالم الألعاب السحري", "יקום הצעצועים הקסום"),
    description: L("Bright primaries, floating balloons and a sunny toy town.", "ألوان زاهية وبالونات طائرة وبلدة ألعاب مشمسة.", "צבעי יסוד עליזים, בלונים מרחפים ועיירת צעצועים שטופת שמש."),
    colors: { bg: "#fff8ef", surface: "#ffffff", surface2: "#fff0dc", ink: "#2b2140", muted: "#6c6283", line: "#eadfd0", primary: "#5b3fd6", primaryInk: "#ffffff", accent: "#d93a40", accentInk: "#ffffff", pop: "#ffc83d" },
    font: "playful",
    radius: 18,
    surfaceStyle: "plastic",
    scene: { skyTop: "#7cc8ff", skyBottom: "#fff2d6", fog: "#fbe9d0", ground: "#9ad77a", groundAlt: "#f5d9a8", sun: "#fff1d6", sunIntensity: 2.6, hemiSky: "#cfe9ff", hemiGround: "#f7d7a8", palette: ["#ff5a5f", "#ffc83d", "#3fb6ff", "#5b3fd6", "#4fd1a1", "#ff8fc8"], particles: "confetti", tempo: 1, bounce: 1, decor: ["balloon", "cloud", "star", "hot-air-balloon"] },
  },
  montessori: {
    key: "montessori",
    name: L("Wooden Montessori", "مونتيسوري الخشبي", "מונטסורי מעץ"),
    description: L("Natural wood, calm earth tones and slow, considered motion.", "خشب طبيعي وألوان ترابية هادئة وحركة متأنية.", "עץ טבעי, גווני אדמה רגועים ותנועה איטית ומחושבת."),
    colors: { bg: "#f6f1e7", surface: "#fffdf8", surface2: "#ede3d2", ink: "#3a2e22", muted: "#6e604e", line: "#e0d4bf", primary: "#7a5a3a", primaryInk: "#ffffff", accent: "#a9502c", accentInk: "#ffffff", pop: "#8aa66b" },
    font: "soft",
    radius: 10,
    surfaceStyle: "flat",
    scene: { skyTop: "#e9e2d4", skyBottom: "#f7f2e8", fog: "#efe6d6", ground: "#d9c4a0", groundAlt: "#c9ad82", sun: "#fff3dc", sunIntensity: 2.2, hemiSky: "#f5ecda", hemiGround: "#cbb08a", palette: ["#c8643b", "#8aa66b", "#e2b45a", "#6f8fa8", "#b9826a", "#d9c4a0"], particles: "leaves", tempo: 0.6, bounce: 0.5, decor: ["cloud", "lollipop-tree"] },
  },
  space: {
    key: "space",
    name: L("Space and Robots", "الفضاء والروبوتات", "חלל ורובוטים"),
    description: L("A starry night, glowing robots and rockets ready for launch.", "ليل مرصّع بالنجوم وروبوتات مضيئة وصواريخ جاهزة للانطلاق.", "לילה זרוע כוכבים, רובוטים זוהרים וטילים מוכנים לשיגור."),
    colors: { bg: "#0f1330", surface: "#181d45", surface2: "#222a5c", ink: "#eef1ff", muted: "#a5acd6", line: "#2d3570", primary: "#62e0ff", primaryInk: "#0b1028", accent: "#ff7ad9", accentInk: "#170b28", pop: "#ffd54a" },
    font: "chunky",
    radius: 14,
    surfaceStyle: "soft",
    scene: { skyTop: "#070a1f", skyBottom: "#2a2f6e", fog: "#1a1f4a", ground: "#3a3f7a", groundAlt: "#5a5fa8", sun: "#c9d6ff", sunIntensity: 1.6, hemiSky: "#5c6cff", hemiGround: "#251a4a", palette: ["#62e0ff", "#ff7ad9", "#ffd54a", "#9b8cff", "#7cffb2", "#f1f3ff"], particles: "stars", tempo: 1, bounce: 0.8, decor: ["star", "flying-saucer", "rocket"], night: true },
  },
  dino: {
    key: "dino",
    name: L("Dinosaur Adventure", "مغامرة الديناصورات", "הרפתקת דינוזאורים"),
    description: L("Jungle greens, warm volcano light and stomping dinosaurs.", "أخضر الأدغال وضوء البركان الدافئ وديناصورات تمشي.", "ירוקי ג׳ונגל, אור הר געש חם ודינוזאורים רוקעים."),
    colors: { bg: "#f2f6e9", surface: "#ffffff", surface2: "#e3edd0", ink: "#1f2d1a", muted: "#5d6e52", line: "#d3dfbf", primary: "#2a7030", primaryInk: "#ffffff", accent: "#c25200", accentInk: "#ffffff", pop: "#ffd23f" },
    font: "chunky",
    radius: 16,
    surfaceStyle: "plastic",
    scene: { skyTop: "#9fd6c2", skyBottom: "#fbe7b5", fog: "#e7efcf", ground: "#6fb556", groundAlt: "#a98a5a", sun: "#ffe0a8", sunIntensity: 2.8, hemiSky: "#d8f3dc", hemiGround: "#8a6b3a", palette: ["#5cb85c", "#f07a3a", "#3fa7c9", "#ffd23f", "#8cc152", "#b39ddb"], particles: "leaves", tempo: 0.9, bounce: 1.1, decor: ["pine-tree", "lollipop-tree", "cloud"] },
  },
  candy: {
    key: "candy",
    name: L("Candy Toyland", "أرض الحلوى", "ארץ הממתקים"),
    description: L("Sugar pastels, sprinkles everywhere and bouncy, happy motion.", "ألوان سكرية ورشّات ملوّنة في كل مكان وحركة مرحة.", "פסטלים מתוקים, סוכריות צבעוניות בכל מקום ותנועה קופצנית."),
    colors: { bg: "#fff3f8", surface: "#ffffff", surface2: "#ffe1ee", ink: "#3d1a35", muted: "#8a5d7e", line: "#f7d2e4", primary: "#c2187a", primaryInk: "#ffffff", accent: "#0e7d72", accentInk: "#ffffff", pop: "#ffd23f" },
    font: "playful",
    radius: 24,
    surfaceStyle: "plastic",
    scene: { skyTop: "#ffc7e2", skyBottom: "#fff6d8", fog: "#ffe6f1", ground: "#ffd6ea", groundAlt: "#c9f3ec", sun: "#fff0f6", sunIntensity: 2.4, hemiSky: "#ffe3f1", hemiGround: "#ffd0a8", palette: ["#ff6fb5", "#20c4b0", "#ffd23f", "#a78bfa", "#ff9f68", "#7dd3fc"], particles: "sprinkles", tempo: 1.3, bounce: 1.4, decor: ["balloon", "heart-balloon", "star", "cloud"] },
  },
  city: {
    key: "city",
    name: L("Miniature City", "المدينة المصغّرة", "העיר המיניאטורית"),
    description: L("Tidy streets, busy little cars and a clean, modern feel.", "شوارع مرتّبة وسيارات صغيرة نشيطة وطابع عصري نظيف.", "רחובות מסודרים, מכוניות קטנות עסוקות ותחושה נקייה ומודרנית."),
    colors: { bg: "#f4f6f8", surface: "#ffffff", surface2: "#e8edf2", ink: "#1d2633", muted: "#5d6b7c", line: "#dbe2ea", primary: "#1a62d6", primaryInk: "#ffffff", accent: "#f5a524", accentInk: "#1d2633", pop: "#21b573" },
    font: "clean",
    radius: 8,
    surfaceStyle: "flat",
    scene: { skyTop: "#a9d2f5", skyBottom: "#eef5fb", fog: "#e6eef6", ground: "#c8d3dc", groundAlt: "#8fd18a", sun: "#ffffff", sunIntensity: 2.6, hemiSky: "#e3f0fb", hemiGround: "#b8c3cc", palette: ["#1f6feb", "#f5a524", "#21b573", "#ef4444", "#8b5cf6", "#f8fafc"], particles: "confetti", tempo: 1.1, bounce: 0.7, decor: ["cloud", "hot-air-balloon"] },
  },
  edu: {
    key: "edu",
    name: L("Premium Educational Toys", "الألعاب التعليمية الراقية", "צעצועים חינוכיים פרימיום"),
    description: L("Quiet confidence: deep navy, warm gold and clear type for parents.", "ثقة هادئة: كحلي عميق وذهبي دافئ وخطوط واضحة للأهل.", "ביטחון שקט: כחול עמוק, זהב חם וטיפוגרפיה בהירה להורים."),
    colors: { bg: "#f7f6f2", surface: "#ffffff", surface2: "#eeece4", ink: "#18213a", muted: "#5a6276", line: "#e1ddd1", primary: "#1c2b5a", primaryInk: "#ffffff", accent: "#c99a2e", accentInk: "#18213a", pop: "#3aa17e" },
    font: "clean",
    radius: 6,
    surfaceStyle: "soft",
    scene: { skyTop: "#d7dff0", skyBottom: "#f7f4ea", fog: "#eceadf", ground: "#e6dfcc", groundAlt: "#cdd6e6", sun: "#fff8e8", sunIntensity: 2.3, hemiSky: "#eef2fb", hemiGround: "#d8ccb0", palette: ["#1c2b5a", "#c99a2e", "#3aa17e", "#b84a4a", "#5d7bd6", "#efe8d6"], particles: "sparkles", tempo: 0.8, bounce: 0.6, decor: ["star", "cloud"] },
  },
  pastel: {
    key: "pastel",
    name: L("Pastel Baby Boutique", "بوتيك الرضّع الباستيل", "בוטיק תינוקות פסטל"),
    description: L("Soft cloud pastels, gentle light and the calmest motion.", "ألوان الغيوم الناعمة وضوء لطيف وأهدأ حركة.", "פסטלים רכים כמו ענן, אור עדין והתנועה הרגועה ביותר."),
    colors: { bg: "#fbf7f4", surface: "#ffffff", surface2: "#f3ebf3", ink: "#3b3446", muted: "#6f6886", line: "#ece2ea", primary: "#7457c0", primaryInk: "#ffffff", accent: "#f29bb1", accentInk: "#3b3446", pop: "#9fd8c5" },
    font: "soft",
    radius: 28,
    surfaceStyle: "soft",
    scene: { skyTop: "#d9e8fb", skyBottom: "#fdf1f4", fog: "#f6eef2", ground: "#f3e6ee", groundAlt: "#dff3ec", sun: "#fff6f0", sunIntensity: 2.0, hemiSky: "#eef4ff", hemiGround: "#f4dfe6", palette: ["#f6b8c8", "#bcd9f6", "#c8ecd9", "#f9e2a6", "#d9c8f1", "#ffffff"], particles: "bubbles", tempo: 0.55, bounce: 0.5, decor: ["cloud", "star", "balloon"] },
  },
};

export function isThemeKey(v: unknown): v is ThemeKey {
  return typeof v === "string" && (THEME_KEYS as readonly string[]).includes(v);
}

/** Display font families per font set: Latin+Arabic face, then Hebrew face (the browser picks per letter). */
export const FONT_SETS: Record<FontSet, { display: string[]; body: string[] }> = {
  playful: { display: ["Baloo Bhaijaan 2", "Fredoka"], body: ["Rubik"] },
  chunky: { display: ["Lalezar", "Secular One"], body: ["Rubik"] },
  clean: { display: ["Alexandria", "Heebo"], body: ["Heebo", "Alexandria"] },
  soft: { display: ["El Messiri", "Varela Round"], body: ["Rubik"] },
};

/** Relative luminance (WCAG) of a #rrggbb colour. */
export function luminance(hex: string): number {
  const v = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;
}

/** WCAG contrast ratio between two colours (1–21). */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/** Black or white text, whichever reads better on a colour. */
export function readableInk(bg: string): string {
  return contrast(bg, "#ffffff") >= contrast(bg, "#111111") ? "#ffffff" : "#111111";
}

export interface ThemeOverrides {
  primary?: string;
  accent?: string;
  background?: string;
  ink?: string;
}

/** The preset with the owner's colour overrides applied; text colours follow for readability. */
export function resolveTheme(key: ThemeKey, o: ThemeOverrides = {}): ThemePreset {
  const base = THEMES[key] ?? THEMES.magical;
  const colors = { ...base.colors };
  if (o.primary) {
    colors.primary = o.primary;
    colors.primaryInk = readableInk(o.primary);
  }
  if (o.accent) {
    colors.accent = o.accent;
    colors.accentInk = readableInk(o.accent);
  }
  if (o.background) colors.bg = o.background;
  if (o.ink && contrast(o.ink, colors.bg) >= 4.5) colors.ink = o.ink;
  if (contrast(colors.ink, colors.bg) < 4.5) colors.ink = readableInk(colors.bg);
  return { ...base, colors };
}
