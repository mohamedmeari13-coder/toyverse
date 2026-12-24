import type { Permission } from "@toyverse/shared";
import type { AdminKey } from "./i18n";

export interface Item {
  href: string;
  label: AdminKey;
  icon: string;
  /** Any one of these is enough to see the item. */
  any: Permission[];
}
export const NAV: { label: AdminKey; items: Item[] }[] = [
  {
    label: "navOverview",
    items: [
      { href: "/admin", label: "navDashboard", icon: "🏠", any: ["dashboard.view"] },
      { href: "/admin/reports", label: "navReports", icon: "📈", any: ["analytics.view"] },
    ],
  },
  {
    label: "navSales",
    items: [
      { href: "/admin/orders", label: "navOrders", icon: "🧾", any: ["orders.view"] },
      { href: "/admin/customers", label: "navCustomers", icon: "👪", any: ["customers.view"] },
      { href: "/admin/coupons", label: "navCoupons", icon: "🏷️", any: ["marketing.manage"] },
      { href: "/admin/gift-cards", label: "navGiftCards", icon: "🎁", any: ["giftcards.manage"] },
    ],
  },
  {
    label: "navCatalogue",
    items: [
      { href: "/admin/products", label: "navProducts", icon: "🧸", any: ["catalog.view"] },
      { href: "/admin/inventory", label: "navInventory", icon: "📦", any: ["inventory.view"] },
      { href: "/admin/categories", label: "navCategories", icon: "🗂️", any: ["catalog.view"] },
      { href: "/admin/sets", label: "navSets", icon: "🎀", any: ["catalog.view"] },
      { href: "/admin/reviews", label: "navReviews", icon: "⭐", any: ["reviews.moderate"] },
      { href: "/admin/media", label: "navMedia", icon: "🖼️", any: ["catalog.edit", "content.manage", "theme.manage"] },
    ],
  },
  {
    label: "navShop",
    items: [
      { href: "/admin/homepage", label: "navHome", icon: "🏡", any: ["settings.manage"] },
      { href: "/admin/appearance", label: "navAppearance", icon: "🎨", any: ["theme.manage", "settings.manage"] },
      { href: "/admin/experiences", label: "navExperiences", icon: "🪐", any: ["settings.manage"] },
      { href: "/admin/gift-finder", label: "navGiftFinder", icon: "🔮", any: ["settings.manage"] },
      { href: "/admin/delivery", label: "navDelivery", icon: "🚚", any: ["delivery.manage"] },
      { href: "/admin/pages", label: "navPages", icon: "📄", any: ["content.manage"] },
    ],
  },
  {
    label: "navSettings",
    items: [
      { href: "/admin/settings", label: "navSettings", icon: "⚙️", any: ["settings.manage"] },
      { href: "/admin/data", label: "navData", icon: "📑", any: ["data.export", "data.import"] },
      { href: "/admin/team", label: "navTeam", icon: "🧑‍🤝‍🧑", any: ["staff.manage"] },
      { href: "/admin/audit", label: "navAudit", icon: "🕑", any: ["audit.view"] },
      { href: "/admin/system", label: "navSystem", icon: "🛠️", any: ["settings.manage"] },
    ],
  },
];

/** The first screen a role may open (for staff who cannot see the dashboard). */
export function firstAllowed(canAny: (...p: Permission[]) => boolean): string | null {
  for (const g of NAV) for (const i of g.items) if (canAny(...i.any)) return i.href;
  return null;
}
