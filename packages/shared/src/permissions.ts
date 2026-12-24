import type { LocalizedText } from "./locales";

/** What staff can do. Roles are sets of these; the API checks the permission, never the role name. */
export const PERMISSION_GROUPS = {
  overview: ["dashboard.view", "analytics.view"],
  catalog: ["catalog.view", "catalog.edit", "catalog.publish", "prices.edit", "reviews.moderate"],
  inventory: ["inventory.view", "inventory.adjust"],
  orders: ["orders.view", "orders.manage", "orders.refund"],
  customers: ["customers.view", "customers.manage", "customers.export"],
  marketing: ["marketing.manage", "giftcards.manage"],
  storefront: ["content.manage", "theme.manage", "delivery.manage"],
  data: ["data.import", "data.export"],
  admin: ["staff.manage", "settings.manage", "audit.view"],
} as const;

export type PermissionGroup = keyof typeof PERMISSION_GROUPS;
export type Permission = (typeof PERMISSION_GROUPS)[PermissionGroup][number];
export const PERMISSIONS = Object.values(PERMISSION_GROUPS).flat() as Permission[];
export const isPermission = (v: string): v is Permission => (PERMISSIONS as string[]).includes(v);

const L = (en: string, ar: string, he: string): LocalizedText => ({ en, ar, he });

export const PERMISSION_GROUP_LABELS: Record<PermissionGroup, LocalizedText> = {
  overview: L("Overview", "نظرة عامة", "סקירה"),
  catalog: L("Catalogue", "الكتالوج", "קטלוג"),
  inventory: L("Stock", "المخزون", "מלאי"),
  orders: L("Orders", "الطلبات", "הזמנות"),
  customers: L("Customers", "الزبائن", "לקוחות"),
  marketing: L("Marketing", "التسويق", "שיווק"),
  storefront: L("Storefront", "واجهة المتجر", "חזית החנות"),
  data: L("Import and export", "الاستيراد والتصدير", "ייבוא וייצוא"),
  admin: L("Administration", "الإدارة", "ניהול"),
};

export const PERMISSION_LABELS: Record<Permission, LocalizedText> = {
  "dashboard.view": L("See the dashboard", "عرض لوحة التحكم", "צפייה בלוח הבקרה"),
  "analytics.view": L("See sales reports", "عرض تقارير المبيعات", "צפייה בדוחות מכירות"),
  "catalog.view": L("See products", "عرض المنتجات", "צפייה במוצרים"),
  "catalog.edit": L("Edit products and categories", "تعديل المنتجات والفئات", "עריכת מוצרים וקטגוריות"),
  "catalog.publish": L("Publish and hide products", "نشر المنتجات وإخفاؤها", "פרסום והסתרת מוצרים"),
  "prices.edit": L("Change prices", "تغيير الأسعار", "שינוי מחירים"),
  "reviews.moderate": L("Approve reviews", "الموافقة على التقييمات", "אישור ביקורות"),
  "inventory.view": L("See stock", "عرض المخزون", "צפייה במלאי"),
  "inventory.adjust": L("Adjust stock", "تعديل المخزون", "עדכון מלאי"),
  "orders.view": L("See orders", "عرض الطلبات", "צפייה בהזמנות"),
  "orders.manage": L("Handle orders", "معالجة الطلبات", "טיפול בהזמנות"),
  "orders.refund": L("Refund and cancel paid orders", "استرداد الطلبات المدفوعة وإلغاؤها", "זיכוי וביטול הזמנות ששולמו"),
  "customers.view": L("See customers", "عرض الزبائن", "צפייה בלקוחות"),
  "customers.manage": L("Edit customers", "تعديل بيانات الزبائن", "עריכת לקוחות"),
  "customers.export": L("Export customer lists", "تصدير قوائم الزبائن", "ייצוא רשימות לקוחות"),
  "marketing.manage": L("Coupons and bundles", "القسائم والباقات", "קופונים וחבילות"),
  "giftcards.manage": L("Issue gift cards", "إصدار بطاقات الهدايا", "הנפקת כרטיסי מתנה"),
  "content.manage": L("Edit the homepage and pages", "تعديل الصفحة الرئيسية والصفحات", "עריכת דף הבית והעמודים"),
  "theme.manage": L("Change the look and 3D settings", "تغيير المظهر وإعدادات العرض ثلاثي الأبعاد", "שינוי המראה והגדרות התלת־ממד"),
  "delivery.manage": L("Delivery zones and pickup", "مناطق التوصيل والاستلام", "אזורי משלוח ואיסוף"),
  "data.import": L("Import products", "استيراد المنتجات", "ייבוא מוצרים"),
  "data.export": L("Export data", "تصدير البيانات", "ייצוא נתונים"),
  "staff.manage": L("Manage staff and roles", "إدارة الموظفين والأدوار", "ניהול צוות ותפקידים"),
  "settings.manage": L("Change store settings", "تغيير إعدادات المتجر", "שינוי הגדרות החנות"),
  "audit.view": L("See the activity log", "عرض سجل النشاط", "צפייה ביומן הפעילות"),
};

const views = PERMISSIONS.filter((p) => p.endsWith(".view"));

export const SYSTEM_ROLES = {
  owner: { name: L("Owner", "المالك", "בעלים"), permissions: PERMISSIONS },
  manager: { name: L("Manager", "مدير", "מנהל/ת"), permissions: PERMISSIONS.filter((p) => p !== "staff.manage" && p !== "settings.manage") },
  clerk: {
    name: L("Shop assistant", "موظف مبيعات", "עובד/ת חנות"),
    permissions: [...views.filter((p) => p !== "analytics.view" && p !== "audit.view"), "inventory.adjust", "orders.manage", "catalog.edit"] as Permission[],
  },
  viewer: { name: L("Read only", "اطلاع فقط", "צפייה בלבד"), permissions: views },
} satisfies Record<string, { name: LocalizedText; permissions: Permission[] }>;

export type SystemRole = keyof typeof SYSTEM_ROLES;

export function hasPermission(granted: readonly string[], needed: Permission | Permission[]): boolean {
  const list = Array.isArray(needed) ? needed : [needed];
  return list.every((p) => granted.includes(p));
}
