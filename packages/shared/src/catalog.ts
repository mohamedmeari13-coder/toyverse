import type { LocalizedText } from "./locales";

/**
 * The toy taxonomy shared by the catalogue, the filters and the gift finder. Merchants add their
 * own categories in the admin; the eight built-in ones each come with their own 3D scene.
 */
const L = (en: string, ar: string, he: string): LocalizedText => ({ en, ar, he });

export const SCENES = ["race-track", "learning-sky", "pastel-nursery", "dollhouse", "robot-lab", "playground", "construction", "jungle"] as const;
export type SceneKey = (typeof SCENES)[number];
export const isScene = (v: unknown): v is SceneKey => typeof v === "string" && (SCENES as readonly string[]).includes(v);

export interface BuiltInCategory {
  slug: string;
  name: LocalizedText;
  blurb: LocalizedText;
  scene: SceneKey;
  /** The library toy that stands for the category on cards. */
  icon: string;
}

export const BUILT_IN_CATEGORIES: BuiltInCategory[] = [
  {
    slug: "vehicles",
    name: L("Cars & Vehicles", "سيارات ومركبات", "מכוניות וכלי רכב"),
    blurb: L("Racers, trucks, trains and everything with wheels.", "سيارات سباق وشاحنات وقطارات وكل ما له عجلات.", "מכוניות מרוץ, משאיות, רכבות וכל מה שיש לו גלגלים."),
    scene: "race-track",
    icon: "racing-car",
  },
  {
    slug: "educational",
    name: L("Educational Toys", "ألعاب تعليمية", "צעצועים חינוכיים"),
    blurb: L("Letters, numbers, puzzles and clever games.", "حروف وأرقام وألغاز وألعاب ذكية.", "אותיות, מספרים, פאזלים ומשחקי חשיבה."),
    scene: "learning-sky",
    icon: "alphabet-block",
  },
  {
    slug: "baby",
    name: L("Baby Toys", "ألعاب الرضّع", "צעצועים לתינוקות"),
    blurb: L("Soft, safe first toys for the littlest hands.", "ألعاب أولى ناعمة وآمنة لأصغر الأيدي.", "צעצועים ראשונים, רכים ובטוחים לידיים הקטנות."),
    scene: "pastel-nursery",
    icon: "stacking-rings",
  },
  {
    slug: "dolls",
    name: L("Dolls & Dollhouses", "دمى وبيوت دمى", "בובות ובתי בובות"),
    blurb: L("Dolls, houses, kitchens and pretend play.", "دمى وبيوت ومطابخ ولعب تخيّلي.", "בובות, בתים, מטבחים ומשחקי דמיון."),
    scene: "dollhouse",
    icon: "dollhouse",
  },
  {
    slug: "robots",
    name: L("Robots & Technology", "روبوتات وتكنولوجيا", "רובוטים וטכנולוגיה"),
    blurb: L("Friendly robots, rockets and science kits.", "روبوتات ودودة وصواريخ وأطقم علوم.", "רובוטים חביבים, טילים וערכות מדע."),
    scene: "robot-lab",
    icon: "toy-robot",
  },
  {
    slug: "outdoor",
    name: L("Outdoor Toys", "ألعاب خارجية", "צעצועי חוץ"),
    blurb: L("Balls, bikes and games for fresh air.", "كرات ودراجات وألعاب للهواء الطلق.", "כדורים, אופניים ומשחקים לאוויר הפתוח."),
    scene: "playground",
    icon: "beach-ball",
  },
  {
    slug: "building",
    name: L("Building Toys", "ألعاب البناء", "צעצועי בנייה"),
    blurb: L("Bricks, blocks and construction sets.", "قطع ومكعبات وأطقم إنشاءات.", "לבנים, קוביות וערכות בנייה."),
    scene: "construction",
    icon: "building-brick",
  },
  {
    slug: "dinosaurs",
    name: L("Dinosaurs & Animals", "ديناصورات وحيوانات", "דינוזאורים וחיות"),
    blurb: L("Roaring dinosaurs and cuddly animal friends.", "ديناصورات تزأر وأصدقاء من الحيوانات.", "דינוזאורים שואגים וחברים מעולם החי."),
    scene: "jungle",
    icon: "dino-rex",
  },
];

export const INTERESTS = {
  vehicles: L("Vehicles", "مركبات", "כלי רכב"),
  space: L("Space", "الفضاء", "חלל"),
  animals: L("Animals", "حيوانات", "חיות"),
  dinosaurs: L("Dinosaurs", "ديناصورات", "דינוזאורים"),
  building: L("Building", "بناء", "בנייה"),
  music: L("Music", "موسيقى", "מוזיקה"),
  art: L("Art & making", "فن وصناعة", "יצירה"),
  science: L("Science", "علوم", "מדע"),
  pretend: L("Pretend play", "لعب تخيّلي", "משחק דמיון"),
  sports: L("Sports", "رياضة", "ספורט"),
  puzzles: L("Puzzles", "ألغاز", "פאזלים"),
  robots: L("Robots", "روبوتات", "רובוטים"),
  nature: L("Nature", "طبيعة", "טבע"),
  dolls: L("Dolls", "دمى", "בובות"),
} as const;
export type Interest = keyof typeof INTERESTS;
export const INTEREST_KEYS = Object.keys(INTERESTS) as Interest[];

/** Educational goals a toy supports. */
export const SKILLS = {
  "fine-motor": L("Fine motor skills", "المهارات الحركية الدقيقة", "מוטוריקה עדינה"),
  "gross-motor": L("Movement & balance", "الحركة والتوازن", "תנועה ושיווי משקל"),
  "problem-solving": L("Problem solving", "حل المشكلات", "פתרון בעיות"),
  creativity: L("Creativity", "الإبداع", "יצירתיות"),
  language: L("Language & letters", "اللغة والحروف", "שפה ואותיות"),
  numbers: L("Numbers & counting", "الأرقام والعدّ", "מספרים וספירה"),
  stem: L("Science & engineering", "العلوم والهندسة", "מדע והנדסה"),
  social: L("Playing together", "اللعب الجماعي", "משחק משותף"),
  sensory: L("Senses", "الحواس", "חושים"),
  imagination: L("Imagination", "الخيال", "דמיון"),
  memory: L("Memory & focus", "الذاكرة والتركيز", "זיכרון וריכוז"),
} as const;
export type Skill = keyof typeof SKILLS;
export const SKILL_KEYS = Object.keys(SKILLS) as Skill[];

export const SETTINGS_OF_USE = ["indoor", "outdoor", "both"] as const;
export type SettingOfUse = (typeof SETTINGS_OF_USE)[number];
export const SETTING_OF_USE_LABELS: Record<SettingOfUse, LocalizedText> = {
  indoor: L("Indoor", "داخل البيت", "בבית"),
  outdoor: L("Outdoor", "في الخارج", "בחוץ"),
  both: L("Indoor & outdoor", "داخل البيت وخارجه", "בבית ובחוץ"),
};

export const OCCASIONS = {
  birthday: L("Birthday", "عيد ميلاد", "יום הולדת"),
  holiday: L("Holiday gift", "هدية عيد", "מתנת חג"),
  newborn: L("New baby", "مولود جديد", "תינוק/ת חדש/ה"),
  school: L("Back to school", "العودة إلى المدرسة", "חזרה לבית הספר"),
  reward: L("A little reward", "مكافأة صغيرة", "פרס קטן"),
  "just-because": L("Just because", "بلا مناسبة", "סתם כי בא לי"),
} as const;
export type Occasion = keyof typeof OCCASIONS;
export const OCCASION_KEYS = Object.keys(OCCASIONS) as Occasion[];

/** Age bands shoppers pick from, in months (max is exclusive). */
export const AGE_BANDS = [
  { key: "0-1", min: 0, max: 12, label: L("Under 1 year", "أقل من سنة", "עד שנה") },
  { key: "1-3", min: 12, max: 36, label: L("1–3 years", "١–٣ سنوات", "1–3 שנים") },
  { key: "3-5", min: 36, max: 72, label: L("3–5 years", "٣–٥ سنوات", "3–5 שנים") },
  { key: "6-8", min: 72, max: 108, label: L("6–8 years", "٦–٨ سنوات", "6–8 שנים") },
  { key: "9-12", min: 108, max: 156, label: L("9–12 years", "٩–١٢ سنة", "9–12 שנים") },
  { key: "13+", min: 156, max: 1200, label: L("13 years and up", "١٣ سنة فأكثر", "13 ומעלה") },
] as const;
export type AgeBandKey = (typeof AGE_BANDS)[number]["key"];
export const ageBand = (key: string) => AGE_BANDS.find((b) => b.key === key);

/** "From 3 years", "0–12 months", "3–8 years", in the shopper's language. */
export function ageLabel(minMonths: number, maxMonths: number | null, locale: "ar" | "he" | "en"): string {
  const yr = (m: number) => Math.round((m / 12) * 10) / 10;
  const months = { en: "months", ar: "شهرًا", he: "חודשים" }[locale];
  const years = { en: "years", ar: "سنوات", he: "שנים" }[locale];
  const from = { en: "From", ar: "من عمر", he: "מגיל" }[locale];
  const plus = { en: "+", ar: "+", he: "+" }[locale];
  if (maxMonths == null || maxMonths >= 1200) {
    return minMonths < 24 ? `${from} ${minMonths} ${months}` : `${yr(minMonths)}${plus} ${years}`;
  }
  if (maxMonths <= 24) return `${minMonths}–${maxMonths} ${months}`;
  return `${yr(minMonths)}–${yr(maxMonths)} ${years}`;
}

/** Safety marks a toy may carry; the label text is shown on the product page. */
export const SAFETY_WARNINGS = {
  "small-parts": L(
    "Warning: small parts. Choking hazard. Not for children under 3 years.",
    "تحذير: قطع صغيرة. خطر الاختناق. غير مناسب للأطفال دون ٣ سنوات.",
    "אזהרה: חלקים קטנים. סכנת חנק. לא מתאים לילדים מתחת לגיל 3.",
  ),
  "adult-supervision": L("Use under the direct supervision of an adult.", "يُستخدم تحت إشراف مباشر من شخص بالغ.", "לשימוש בהשגחה ישירה של מבוגר."),
  batteries: L("Contains batteries. Keep button cells away from children.", "يحتوي على بطاريات. أبقِ البطاريات الزرّية بعيدًا عن الأطفال.", "מכיל סוללות. יש להרחיק סוללות כפתור מילדים."),
  magnets: L("Contains magnets. Swallowed magnets can cause serious injury.", "يحتوي على مغناطيس. ابتلاع المغناطيس قد يسبب إصابات خطيرة.", "מכיל מגנטים. בליעת מגנטים עלולה לגרום לפציעה חמורה."),
  "cords": L("Long cords: strangulation hazard for babies.", "حبال طويلة: خطر الاختناق للرضّع.", "חבלים ארוכים: סכנת חניקה לתינוקות."),
  "protective-gear": L("Wear protective equipment. Not for use in traffic.", "استخدم معدات الحماية. لا يُستخدم في الطريق.", "יש להשתמש בציוד מגן. לא לשימוש בכביש."),
  balloons: L("Uninflated or broken balloons can cause suffocation.", "البالونات غير المنفوخة أو الممزقة قد تسبب الاختناق.", "בלונים לא מנופחים או קרועים עלולים לגרום לחנק."),
} as const;
export type SafetyWarning = keyof typeof SAFETY_WARNINGS;
export const SAFETY_KEYS = Object.keys(SAFETY_WARNINGS) as SafetyWarning[];

export const MATERIALS = {
  wood: L("Wood", "خشب", "עץ"),
  plastic: L("Plastic", "بلاستيك", "פלסטיק"),
  "recycled-plastic": L("Recycled plastic", "بلاستيك معاد تدويره", "פלסטיק ממוחזר"),
  plush: L("Plush fabric", "قماش قطيفة", "בד פרוותי"),
  cotton: L("Cotton", "قطن", "כותנה"),
  silicone: L("Food-grade silicone", "سيليكون غذائي", "סיליקון בדרגת מזון"),
  metal: L("Metal", "معدن", "מתכת"),
  cardboard: L("Cardboard", "كرتون", "קרטון"),
  rubber: L("Natural rubber", "مطاط طبيعي", "גומי טבעי"),
} as const;
export type MaterialKey = keyof typeof MATERIALS;
export const MATERIAL_KEYS = Object.keys(MATERIALS) as MaterialKey[];
