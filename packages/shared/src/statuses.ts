import type { LocalizedText } from "./locales";

/** Order life cycle, shared by the API, the order tracking page and the admin. */
export const ORDER_STATUSES = ["PENDING_PAYMENT", "CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED", "REFUNDED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["ONLINE", "COD", "WHATSAPP", "GIFT_CARD", "IN_STORE"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const FULFILMENTS = ["DELIVERY", "PICKUP"] as const;
export type Fulfilment = (typeof FULFILMENTS)[number];

const L = (en: string, ar: string, he: string): LocalizedText => ({ en, ar, he });

export const ORDER_STATUS_LABELS: Record<OrderStatus, LocalizedText> = {
  PENDING_PAYMENT: L("Waiting for payment", "بانتظار الدفع", "ממתינה לתשלום"),
  CONFIRMED: L("Confirmed", "مؤكَّد", "אושרה"),
  PREPARING: L("Being prepared", "قيد التجهيز", "בהכנה"),
  READY_FOR_PICKUP: L("Ready for pickup", "جاهز للاستلام", "מוכנה לאיסוף"),
  OUT_FOR_DELIVERY: L("Out for delivery", "في الطريق إليك", "בדרך אליך"),
  COMPLETED: L("Completed", "مكتمل", "הושלמה"),
  CANCELLED: L("Cancelled", "ملغى", "בוטלה"),
  REFUNDED: L("Refunded", "مُسترَد", "זוכתה"),
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, LocalizedText> = {
  ONLINE: L("Card online", "بطاقة عبر الإنترنت", "כרטיס אונליין"),
  COD: L("Cash on delivery", "الدفع عند الاستلام", "תשלום במזומן בעת המסירה"),
  WHATSAPP: L("Arranged on WhatsApp", "بالترتيب عبر واتساب", "בתיאום בוואטסאפ"),
  GIFT_CARD: L("Gift card", "بطاقة هدية", "כרטיס מתנה"),
  IN_STORE: L("Pay in the shop", "الدفع في المتجر", "תשלום בחנות"),
};

/** The next steps staff may take from each status. */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "CANCELLED"],
  PREPARING: ["READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "CANCELLED"],
  READY_FOR_PICKUP: ["COMPLETED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["COMPLETED", "CANCELLED"],
  COMPLETED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

export function canMoveOrder(from: OrderStatus, to: OrderStatus, fulfilment: Fulfilment): boolean {
  if (!ORDER_TRANSITIONS[from].includes(to)) return false;
  if (to === "READY_FOR_PICKUP" && fulfilment !== "PICKUP") return false;
  if (to === "OUT_FOR_DELIVERY" && fulfilment !== "DELIVERY") return false;
  return true;
}

/** The customer-facing timeline for an order (what the tracking page draws). */
export function orderTimeline(fulfilment: Fulfilment): OrderStatus[] {
  return fulfilment === "PICKUP" ? ["CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "COMPLETED"] : ["CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "COMPLETED"];
}
