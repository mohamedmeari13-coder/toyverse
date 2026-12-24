"use client";

import Link from "next/link";
import { href, money, posterUrl } from "@/lib/format";
import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import type { Totals } from "@/lib/types";

/** The cart's lines with quantity steppers; used in the drawer and on the cart page. */
export function CartLines({ compact }: { compact?: boolean }) {
  const { t, locale } = useSite();
  const cart = useShop((s) => s.cart);
  const setQuantity = useShop((s) => s.setQuantity);
  const remove = useShop((s) => s.remove);
  const close = useShop((s) => s.setCartOpen);
  if (!cart) return null;
  const fail = t("errorGeneric");
  return (
    <ul className="divide-y divide-line">
      {cart.lines.map((l) => {
        const img = l.image?.url ?? posterUrl(l.toy);
        const max = Math.max(1, Math.min(20, l.available));
        return (
          <li key={l.key} className="flex gap-3 py-3">
            <Link href={href(locale, l.kind === "bundle" ? "/sets" : `/p/${l.slug}`)} onClick={() => close(false)} aria-label={l.variantName ? `${l.name}, ${l.variantName}` : l.name} className={`shrink-0 overflow-hidden rounded-2xl bg-surface-2 ${compact ? "size-20" : "size-24"}`}>
              {img && <img src={img} alt="" className="size-full object-contain p-1.5" width={96} height={96} loading="lazy" />}
            </Link>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{l.name}</p>
                  {l.variantName && <p className="text-sm text-muted">{l.variantName}</p>}
                </div>
                <p className="num shrink-0 font-bold">{money(l.totalMinor, locale)}</p>
              </div>
              {l.issue === "reduced" && <p className="text-sm font-semibold text-accent">{t("lineReduced", { n: l.available })}</p>}
              {l.issue === "out_of_stock" && <p className="text-sm font-semibold text-accent">{t("lineSoldOut")}</p>}
              {l.issue === "unavailable" && <p className="text-sm font-semibold text-accent">{t("lineUnavailable")}</p>}
              <div className="flex items-center gap-3">
                {!l.issue || l.issue === "reduced" ? (
                  <div className="inline-flex items-center rounded-full bg-surface ring-1 ring-line" role="group" aria-label={`${t("quantity")}: ${l.name}`}>
                    <button type="button" className="grid size-10 place-items-center rounded-full text-lg font-bold hover:bg-surface-2 disabled:opacity-40" aria-label={t("less")} disabled={l.quantity <= 1} onClick={() => setQuantity(locale, l.key, l.quantity - 1, fail)}>
                      −
                    </button>
                    <span className="num w-8 text-center font-bold" aria-live="polite">
                      {l.quantity}
                    </span>
                    <button type="button" className="grid size-10 place-items-center rounded-full text-lg font-bold hover:bg-surface-2 disabled:opacity-40" aria-label={t("more")} disabled={l.quantity >= max} onClick={() => setQuantity(locale, l.key, l.quantity + 1, fail)}>
                      +
                    </button>
                  </div>
                ) : null}
                <button type="button" className="text-sm font-semibold text-muted underline hover:text-accent" onClick={() => remove(locale, l.key, fail)} aria-label={t("removeItem", { name: l.name })}>
                  {t("remove")}
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Totals rows: toys, discount, delivery, fees, gift card, total with VAT. */
export function CartTotals({ totals, deliveryKnown = false, pickup = false }: { totals: Totals; deliveryKnown?: boolean; pickup?: boolean }) {
  const { t, locale } = useSite();
  const row = "flex items-center justify-between gap-4";
  return (
    <dl className="space-y-1.5 text-[0.97rem]">
      <div className={row}>
        <dt>{t("subtotal")}</dt>
        <dd className="num">{money(totals.subtotalMinor, locale)}</dd>
      </div>
      {totals.discountMinor > 0 && (
        <div className={`${row} font-semibold text-[color-mix(in_srgb,var(--c-primary)_80%,var(--c-ink))]`}>
          <dt>
            {t("discount")}
            {totals.coupon?.applied ? ` (${totals.coupon.code})` : ""}
          </dt>
          <dd className="num">−{money(totals.discountMinor, locale)}</dd>
        </div>
      )}
      <div className={row}>
        <dt>{pickup ? t("pickupRow") : t("delivery")}</dt>
        <dd className="num">{deliveryKnown ? (totals.deliveryMinor === 0 ? t("deliveryFree") : money(totals.deliveryMinor, locale)) : <span className="text-muted">{t("deliveryLater")}</span>}</dd>
      </div>
      {totals.codFeeMinor > 0 && (
        <div className={row}>
          <dt>{t("codFee")}</dt>
          <dd className="num">{money(totals.codFeeMinor, locale)}</dd>
        </div>
      )}
      {totals.giftWrapMinor > 0 && (
        <div className={row}>
          <dt>{t("giftWrap")}</dt>
          <dd className="num">{money(totals.giftWrapMinor, locale)}</dd>
        </div>
      )}
      {totals.giftCardMinor > 0 && (
        <div className={row}>
          <dt>{t("giftCardUsed")}</dt>
          <dd className="num">−{money(totals.giftCardMinor, locale)}</dd>
        </div>
      )}
      <div className={`${row} border-t border-line pt-2 text-lg font-extrabold`}>
        <dt>{t("total")}</dt>
        <dd className="num">{money(totals.totalMinor, locale)}</dd>
      </div>
      <div>
        <dd className="text-xs text-muted">{t("vatIncluded", { vat: money(totals.vatMinor, locale) })}</dd>
      </div>
    </dl>
  );
}
