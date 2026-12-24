import { formatMoney, isLocale, type Locale } from "@toyverse/shared";

/**
 * Customer and staff messages in Arabic, Hebrew and English. Each template gives a subject, a
 * plain-text body (also used for SMS and WhatsApp) and simple HTML with the right text direction.
 * Only facts from the payload are used: no message promises anything the shop has not done.
 */
type P = Record<string, unknown>;
type T = { subject: string; lines: string[]; action?: { label: string; url: string } };
type Builder = (p: P, money: (minor: unknown) => string, store: string) => Record<Locale, T>;

const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

const TEMPLATES = {
  /** Placed without online payment (cash on delivery, WhatsApp, in the shop). */
  order_placed: (p, money, store) => ({
    en: { subject: `${store}: we received order ${s(p.number)}`, lines: [`Hello ${s(p.name)},`, `Thank you! We received your order ${s(p.number)} for ${money(p.totalMinor)}.`, s(p.paymentEn), p.pickup ? `We will tell you when it is ready for pickup at ${s(p.place)}.` : `Expected delivery: ${s(p.eta)}.`], action: { label: "Track your order", url: s(p.url) } },
    ar: { subject: `${store}: استلمنا طلبك ${s(p.number)}`, lines: [`مرحباً ${s(p.name)}،`, `شكراً لك! استلمنا طلبك ${s(p.number)} بقيمة ${money(p.totalMinor)}.`, s(p.paymentAr), p.pickup ? `سنبلغك عندما يصبح جاهزاً للاستلام من ${s(p.place)}.` : `موعد التوصيل المتوقع: ${s(p.eta)}.`], action: { label: "تتبّع طلبك", url: s(p.url) } },
    he: { subject: `${store}: קיבלנו את הזמנה ${s(p.number)}`, lines: [`שלום ${s(p.name)},`, `תודה! קיבלנו את הזמנה ${s(p.number)} בסך ${money(p.totalMinor)}.`, s(p.paymentHe), p.pickup ? `נעדכן כשההזמנה תהיה מוכנה לאיסוף ב${s(p.place)}.` : `מועד משלוח משוער: ${s(p.eta)}.`], action: { label: "מעקב הזמנה", url: s(p.url) } },
  }),
  order_paid: (p, money, store) => ({
    en: { subject: `${store}: order ${s(p.number)} confirmed`, lines: [`Hello ${s(p.name)},`, `We received your payment of ${money(p.paidMinor)} for order ${s(p.number)}.`, p.pickup ? `We will tell you when it is ready for pickup at ${s(p.place)}.` : `Expected delivery: ${s(p.eta)}.`], action: { label: "Track your order", url: s(p.url) } },
    ar: { subject: `${store}: تم تأكيد الطلب ${s(p.number)}`, lines: [`مرحباً ${s(p.name)}،`, `استلمنا دفعتك بقيمة ${money(p.paidMinor)} للطلب ${s(p.number)}.`, p.pickup ? `سنبلغك عندما يصبح جاهزاً للاستلام من ${s(p.place)}.` : `موعد التوصيل المتوقع: ${s(p.eta)}.`], action: { label: "تتبّع طلبك", url: s(p.url) } },
    he: { subject: `${store}: הזמנה ${s(p.number)} אושרה`, lines: [`שלום ${s(p.name)},`, `קיבלנו את התשלום בסך ${money(p.paidMinor)} עבור הזמנה ${s(p.number)}.`, p.pickup ? `נעדכן כשההזמנה תהיה מוכנה לאיסוף ב${s(p.place)}.` : `מועד משלוח משוער: ${s(p.eta)}.`], action: { label: "מעקב הזמנה", url: s(p.url) } },
  }),
  order_status: (p, _m, store) => ({
    en: { subject: `${store}: order ${s(p.number)} – ${s(p.statusEn)}`, lines: [`Hello ${s(p.name)},`, `Your order ${s(p.number)}: ${s(p.statusEn)}.`, s(p.note), p.trackingCode ? `Courier tracking: ${s(p.courier)} ${s(p.trackingCode)}` : ""], action: { label: "Order details", url: s(p.url) } },
    ar: { subject: `${store}: الطلب ${s(p.number)} – ${s(p.statusAr)}`, lines: [`مرحباً ${s(p.name)}،`, `طلبك ${s(p.number)}: ${s(p.statusAr)}.`, s(p.note), p.trackingCode ? `رقم تتبّع شركة التوصيل: ${s(p.courier)} ${s(p.trackingCode)}` : ""], action: { label: "تفاصيل الطلب", url: s(p.url) } },
    he: { subject: `${store}: הזמנה ${s(p.number)} – ${s(p.statusHe)}`, lines: [`שלום ${s(p.name)},`, `ההזמנה שלך ${s(p.number)}: ${s(p.statusHe)}.`, s(p.note), p.trackingCode ? `מעקב שליח: ${s(p.courier)} ${s(p.trackingCode)}` : ""], action: { label: "פרטי ההזמנה", url: s(p.url) } },
  }),
  password_reset: (p, _m, store) => ({
    en: { subject: `${store}: reset your password`, lines: ["Someone asked to reset the password of this account. If it was not you, ignore this message.", "The link works for 30 minutes."], action: { label: "Choose a new password", url: s(p.url) } },
    ar: { subject: `${store}: إعادة تعيين كلمة المرور`, lines: ["طلب أحدهم إعادة تعيين كلمة مرور هذا الحساب. إن لم تكن أنت، تجاهل هذه الرسالة.", "الرابط صالح لمدة 30 دقيقة."], action: { label: "اختر كلمة مرور جديدة", url: s(p.url) } },
    he: { subject: `${store}: איפוס סיסמה`, lines: ["התבקש איפוס סיסמה לחשבון זה. אם לא ביקשת, אפשר להתעלם מההודעה.", "הקישור תקף ל-30 דקות."], action: { label: "בחירת סיסמה חדשה", url: s(p.url) } },
  }),
  gift_card: (p, money, store) => ({
    en: { subject: `${store}: a gift card for you`, lines: [`A gift card worth ${money(p.amountMinor)}.`, `Code: ${s(p.code)}`, p.message ? `“${s(p.message)}”` : "", p.expires ? `Valid until ${s(p.expires)}.` : ""] },
    ar: { subject: `${store}: بطاقة هدية لك`, lines: [`بطاقة هدية بقيمة ${money(p.amountMinor)}.`, `الرمز: ${s(p.code)}`, p.message ? `«${s(p.message)}»` : "", p.expires ? `صالحة حتى ${s(p.expires)}.` : ""] },
    he: { subject: `${store}: כרטיס מתנה בשבילך`, lines: [`כרטיס מתנה בשווי ${money(p.amountMinor)}.`, `קוד: ${s(p.code)}`, p.message ? `"${s(p.message)}"` : "", p.expires ? `בתוקף עד ${s(p.expires)}.` : ""] },
  }),
  newsletter_confirm: (p, _m, store) => ({
    en: { subject: `${store}: confirm your subscription`, lines: ["Someone asked to receive new toys and offers from us at this address. If it was not you, ignore this message and nothing changes.", "Every email has a link to stop."], action: { label: "Confirm my subscription", url: s(p.url) } },
    ar: { subject: `${store}: أكّد اشتراكك`, lines: ["طلب أحدهم تلقي الألعاب الجديدة والعروض منا على هذا العنوان. إن لم تكن أنت، تجاهل هذه الرسالة ولن يتغيّر شيء.", "في كل رسالة رابط للإيقاف."], action: { label: "أكّد اشتراكي", url: s(p.url) } },
    he: { subject: `${store}: אישור ההרשמה`, lines: ["התבקשה הרשמה לקבלת צעצועים חדשים ומבצעים לכתובת הזו. אם לא ביקשת, אפשר להתעלם מההודעה ושום דבר לא ישתנה.", "בכל מייל יש קישור להפסקה."], action: { label: "אישור ההרשמה", url: s(p.url) } },
  }),
  staff_new_order: (p, money, store) => ({
    en: { subject: `${store}: new order ${s(p.number)}`, lines: [`${s(p.name)}: ${money(p.totalMinor)}, ${s(p.items)} items, ${p.pickup ? "pickup" : "delivery"}, ${s(p.paymentEn)}.`], action: { label: "Open in admin", url: s(p.url) } },
    ar: { subject: `${store}: طلب جديد ${s(p.number)}`, lines: [`${s(p.name)}: ${money(p.totalMinor)}، ${s(p.items)} قطع، ${p.pickup ? "استلام" : "توصيل"}، ${s(p.paymentAr)}.`], action: { label: "فتح في الإدارة", url: s(p.url) } },
    he: { subject: `${store}: הזמנה חדשה ${s(p.number)}`, lines: [`${s(p.name)}: ${money(p.totalMinor)}, ${s(p.items)} פריטים, ${p.pickup ? "איסוף" : "משלוח"}, ${s(p.paymentHe)}.`], action: { label: "פתיחה בניהול", url: s(p.url) } },
  }),
  low_stock: (p, _m, store) => ({
    en: { subject: `${store}: stock is running low`, lines: ["These items reached their low-stock level:", s(p.items)], action: { label: "Open stock", url: s(p.url) } },
    ar: { subject: `${store}: المخزون ينفد`, lines: ["وصلت هذه المنتجات إلى حد المخزون المنخفض:", s(p.items)], action: { label: "فتح المخزون", url: s(p.url) } },
    he: { subject: `${store}: המלאי אוזל`, lines: ["הפריטים האלה הגיעו לרמת המלאי הנמוכה:", s(p.items)], action: { label: "פתיחת המלאי", url: s(p.url) } },
  }),
} satisfies Record<string, Builder>;

export type TemplateName = keyof typeof TEMPLATES;
export const TEMPLATE_NAMES = Object.keys(TEMPLATES) as TemplateName[];

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function render(name: TemplateName, localeIn: string, payload: P, storeName: string) {
  const locale: Locale = isLocale(localeIn) ? localeIn : "ar";
  const money = (minor: unknown) => formatMoney(Number(minor) || 0, "ILS", locale);
  const t = (TEMPLATES[name] as Builder)(payload, money, storeName)[locale];
  const lines = t.lines.filter(Boolean);
  const text = [...lines, t.action ? `${t.action.label}: ${t.action.url}` : ""].filter(Boolean).join("\n");
  const dir = locale === "en" ? "ltr" : "rtl";
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="margin:0;background:#fff4e6;padding:24px;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" style="max-width:560px;margin:auto;background:#ffffff;border-radius:22px;padding:28px;color:#2b2140;text-align:${dir === "rtl" ? "right" : "left"};border:3px solid #ffd9a8">
<tr><td style="font-size:20px;font-weight:bold;color:#5b3fd6;padding-bottom:16px">${esc(storeName)}</td></tr>
${lines.map((l) => `<tr><td style="font-size:16px;line-height:1.6;padding:4px 0;white-space:pre-line">${esc(l)}</td></tr>`).join("")}
${t.action ? `<tr><td style="padding-top:20px"><a href="${esc(t.action.url)}" style="display:inline-block;background:#5b3fd6;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold">${esc(t.action.label)}</a></td></tr>` : ""}
</table></body></html>`;
  return { subject: t.subject, text, html };
}
