import { formatMoney, intlLocale, parsePhone, type Locale } from "@toyverse/shared";

export const money = (minor: number, locale: Locale) => formatMoney(minor, "ILS", locale);

/** A phone number as people write it here (050-123-4567), whatever form it was stored in. */
export const phoneText = (phone: string) => parsePhone(phone)?.display ?? phone;

export function num(n: number, locale: Locale, digits = 0): string {
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits }).format(n);
}

export function date(iso: string | Date, locale: Locale, style: "short" | "long" | "day" = "long"): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const opts: Intl.DateTimeFormatOptions =
    style === "day" ? { weekday: "long", day: "numeric", month: "long" } : style === "short" ? { day: "numeric", month: "numeric", year: "2-digit" } : { day: "numeric", month: "long", year: "numeric" };
  return new Intl.DateTimeFormat(intlLocale(locale), { ...opts, timeZone: "Asia/Jerusalem" }).format(d);
}

export function dateTime(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" }).format(new Date(iso));
}

/** A path inside the store, in the visitor's language. */
export function href(locale: Locale, path: string): string {
  if (/^(https?:|mailto:|tel:)/.test(path)) return path;
  return `/${locale}${path.startsWith("/") ? path : `/${path}`}`.replace(/\/$/, "") || `/${locale}`;
}

/** The poster picture of a library toy (rendered at build time, see npm run posters). */
export function posterUrl(toy: { id: string; variant: string | null } | null | undefined): string | null {
  // The API always names a colour for library toys (their first colour when none was chosen).
  if (!toy?.variant) return null;
  return `/library/${toy.id}--${toy.variant}.webp`;
}

/** A WhatsApp chat link for an Israeli number (05x… or +972…). */
export function whatsappLink(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^0/, "972");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
