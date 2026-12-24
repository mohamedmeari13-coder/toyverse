"use client";

import Link from "next/link";
import { href } from "@/lib/format";
import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import { CartIcon, HeartIcon } from "../store/Icons";

export function SaveButton({ productId, name, className = "absolute end-3 top-3 z-10" }: { productId: string; name: string; className?: string }) {
  const { t, locale } = useSite();
  const saved = useShop((s) => s.saved.has(productId));
  const toggle = useShop((s) => s.toggleSaved);
  return (
    <button
      type="button"
      onClick={() => toggle(locale, productId, t("errorGeneric"))}
      aria-pressed={saved}
      aria-label={saved ? t("unsaveToy", { name }) : t("saveToy", { name })}
      className={`${className} grid size-10 place-items-center rounded-full bg-surface/90 shadow-sm transition hover:scale-110 ${saved ? "text-accent" : "text-ink"}`}
    >
      <HeartIcon filled={saved} />
    </button>
  );
}

/** Add to cart straight from the shelf when there is one choice, else go and choose. */
export function CardActions({ product }: { product: { id: string; slug: string; name: string; inStock: boolean; single: boolean; variantId: string | null } }) {
  const { t, locale } = useSite();
  const add = useShop((s) => s.add);
  const busy = useShop((s) => s.busy === product.variantId);
  const cls = "relative z-10 btn btn-primary btn-sm !min-h-11 w-full !px-3";
  if (!product.inStock) return <span className="relative z-10 grid min-h-11 place-items-center rounded-full bg-surface-2 text-sm font-semibold text-muted">{t("soldOut")}</span>;
  if (!product.single || !product.variantId)
    return (
      <Link href={href(locale, `/p/${product.slug}`)} className={`${cls} btn-ghost !shadow-[inset_0_0_0_1.5px_var(--c-line)]`} aria-label={`${t("chooseOptions")}: ${product.name}`}>
        {t("chooseOptions")}
      </Link>
    );
  return (
    <button type="button" className={cls} disabled={busy} onClick={() => add(locale, { variantId: product.variantId! }, t("added"), t("errorGeneric"))} aria-label={`${t("addToCart")}: ${product.name}`}>
      <CartIcon className="size-4" />
      <span>{busy ? t("adding") : t("addToCart")}</span>
    </button>
  );
}
