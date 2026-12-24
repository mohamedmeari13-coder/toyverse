"use client";

import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import { CartIcon } from "../store/Icons";

export function AddSet({ bundleId, name, inStock }: { bundleId: string; name: string; inStock: boolean }) {
  const { t, locale } = useSite();
  const add = useShop((s) => s.add);
  const busy = useShop((s) => s.busy === bundleId);
  return (
    <button type="button" className="btn btn-primary" disabled={!inStock || busy} aria-label={`${inStock ? t("addSet") : t("soldOut")}: ${name}`} onClick={() => add(locale, { bundleId }, t("added"), t("errorGeneric"))}>
      <CartIcon /> {inStock ? t("addSet") : t("soldOut")}
    </button>
  );
}
