"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { href, money } from "@/lib/format";
import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import { CartLines, CartTotals } from "../flow/CartParts";
import { CloseIcon } from "./Icons";

/** The cart as a side panel (a modal dialog: focus stays inside, Escape closes it). */
export function CartDrawer() {
  const { t, locale } = useSite();
  const open = useShop((s) => s.cartOpen);
  const setOpen = useShop((s) => s.setCartOpen);
  const cart = useShop((s) => s.cart);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const empty = !cart || cart.lines.length === 0;
  return (
    <dialog
      ref={dialog}
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === dialog.current && setOpen(false)}
      aria-labelledby="cart-title"
      className="m-0 ms-auto h-dvh max-h-none w-[min(94vw,430px)] max-w-none bg-bg p-0 text-ink shadow-2xl backdrop:bg-ink/40 open:flex open:flex-col"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 id="cart-title" className="font-display text-2xl font-bold">
          {t("cartTitle")}
        </h2>
        <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full hover:bg-surface-2" aria-label={t("closeCart")}>
          <CloseIcon />
        </button>
      </div>
      {empty ? (
        <div className="grid flex-1 place-content-center gap-4 p-8 text-center">
          <img src="/library/gift-box--blue.webp" alt="" className="mx-auto size-36 object-contain" width={144} height={144} />
          <p className="font-display text-xl font-bold">{t("cartEmpty")}</p>
          <p className="text-muted">{t("cartEmptyHint")}</p>
          <Link href={href(locale, "/products")} onClick={() => setOpen(false)} className="btn btn-primary mx-auto">
            {t("continueShopping")}
          </Link>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-auto px-5 py-3">
            <CartLines compact />
          </div>
          <div className="space-y-3 border-t border-line bg-surface px-5 py-4">
            <CartTotals totals={cart.totals} />
            {cart.minOrderMinor > cart.totals.subtotalMinor && <p className="text-sm font-semibold text-accent">{t("minOrder", { price: money(cart.minOrderMinor, locale) })}</p>}
            <Link
              href={href(locale, "/checkout")}
              onClick={() => setOpen(false)}
              aria-disabled={!cart.canCheckout}
              className={`btn btn-primary w-full text-lg ${cart.canCheckout ? "" : "pointer-events-none opacity-50"}`}
            >
              {t("checkout")} · <span className="num">{money(cart.totals.totalMinor, locale)}</span>
            </Link>
            <Link href={href(locale, "/cart")} onClick={() => setOpen(false)} className="block text-center text-sm font-semibold text-primary underline">
              {t("cartTitle")}
            </Link>
          </div>
        </>
      )}
    </dialog>
  );
}
