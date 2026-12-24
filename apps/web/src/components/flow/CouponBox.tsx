"use client";

import { useId, useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import type { Cart } from "@/lib/types";

export function CouponBox({ onChange }: { onChange?: () => void }) {
  const { t, locale } = useSite();
  const id = useId();
  const cart = useShop((s) => s.cart);
  const setCart = useShop((s) => s.setCart);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const c = cart?.coupon;

  if (c)
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3">
        <p className="text-sm">
          <span className="num font-bold">{c.code}</span> · {c.applied ? t("couponApplied", { code: c.code }) : c.reason === "min_subtotal" ? t("couponMin", { code: c.code }) : c.reason === "not_applicable" ? t("couponNotApplicable", { code: c.code }) : t("couponInvalid")}
        </p>
        <button
          type="button"
          className="text-sm font-semibold underline"
          onClick={async () => {
            setCart(await api<Cart>("/cart/coupon", { method: "DELETE", locale }));
            onChange?.();
          }}
        >
          {t("couponRemove")}
        </button>
      </div>
    );

  // A group, not a form: the box also sits inside the checkout form, and forms cannot nest.
  const apply = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      setCart(await api<Cart>("/cart/coupon", { method: "POST", body: { code: code.trim() }, locale }));
      setCode("");
      onChange?.();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? t("tooMany") : t("couponInvalid"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {t("couponLabel")}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void apply();
            }
          }}
          className="input !min-h-11 uppercase" autoComplete="off" spellCheck={false} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-e` : undefined} />
        <button type="button" onClick={() => void apply()} className="btn btn-ghost btn-sm shrink-0" disabled={busy}>
          {t("couponApply")}
        </button>
      </div>
      {error && (
        <p id={`${id}-e`} role="alert" className="text-sm font-semibold text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
