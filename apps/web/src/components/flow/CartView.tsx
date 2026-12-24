"use client";

import Link from "next/link";
import { href, money } from "@/lib/format";
import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import type { Cart } from "@/lib/types";
import { CartLines, CartTotals } from "./CartParts";
import { CouponBox } from "./CouponBox";

/** The cart page. `initial` is the cart as the server read it, shown until the browser's own copy loads. */
export function CartView({ initial }: { initial?: Cart | null }) {
  const { t, locale } = useSite();
  const cart = useShop((s) => s.cart) ?? initial ?? null;
  // Keeps the footer where it will end up while the cart loads.
  if (!cart) return <p className="min-h-[26rem] text-muted">{t("loading")}</p>;
  if (cart.lines.length === 0)
    return (
      <div className="card dots grid place-items-center gap-4 px-6 py-16 text-center">
        <img src="/library/gift-box--blue.webp" alt="" width={160} height={160} className="size-36 object-contain" />
        <p className="font-display text-2xl font-bold">{t("cartEmpty")}</p>
        <p className="text-muted">{t("cartEmptyHint")}</p>
        <Link href={href(locale, "/products")} className="btn btn-primary">
          {t("continueShopping")}
        </Link>
      </div>
    );
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
      <div className="card px-5 py-2">
        <CartLines />
      </div>
      <aside className="card h-fit space-y-4 p-5 lg:sticky lg:top-32">
        <CouponBox />
        <CartTotals totals={cart.totals} />
        {cart.minOrderMinor > cart.totals.subtotalMinor && <p className="text-sm font-semibold text-accent">{t("minOrder", { price: money(cart.minOrderMinor, locale) })}</p>}
        <Link href={href(locale, "/checkout")} aria-disabled={!cart.canCheckout} className={`btn btn-primary w-full text-lg ${cart.canCheckout ? "" : "pointer-events-none opacity-50"}`}>
          {t("checkout")}
        </Link>
        <Link href={href(locale, "/products")} className="block text-center text-sm font-semibold text-primary underline">
          {t("continueShopping")}
        </Link>
      </aside>
    </div>
  );
}
