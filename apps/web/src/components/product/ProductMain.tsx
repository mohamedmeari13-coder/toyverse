"use client";

import { useState } from "react";
import { money } from "@/lib/format";
import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import type { ProductDetail } from "@/lib/types";
import { ProductViewer } from "@/scenes/ProductViewer";
import { SaveButton } from "../catalog/CardActions";
import { CartIcon, WhatsappIcon } from "../store/Icons";

/** The top of a toy's page: the 3D viewer and the buying box, sharing the chosen colour. */
export function ProductMain({ product: p, initialVariant, whatsapp }: { product: ProductDetail; initialVariant: string | null; whatsapp: string | null }) {
  const { t, locale, settings } = useSite();
  const [variantId, setVariantId] = useState(initialVariant ?? p.defaultVariantId ?? p.variants[0]?.id ?? null);
  const [quantity, setQuantity] = useState(1);
  const add = useShop((s) => s.add);
  const busy = useShop((s) => s.busy === variantId);
  const v = p.variants.find((x) => x.id === variantId) ?? p.variants[0];
  const price = v?.priceMinor ?? p.priceMinor;
  const was = v?.compareAtMinor ?? p.compareAtMinor;
  const inStock = v?.inStock ?? p.inStock;
  const fewLeft = v?.fewLeft ?? null;

  const choose = (id: string) => {
    setVariantId(id);
    setQuantity(1);
    const url = new URL(location.href);
    url.searchParams.set("v", id);
    history.replaceState(history.state, "", url);
  };

  const waText = `${p.name}${v && p.variants.length > 1 ? ` (${v.name})` : ""} · ${money(price, locale)}\n${typeof location !== "undefined" ? location.href : ""}`;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
      <div className="lg:sticky lg:top-32 lg:self-start">
        <ProductViewer product={p} variantId={variantId} />
      </div>
      <div className="space-y-6">
        <div>
          {p.brand && <p className="text-sm font-bold uppercase tracking-wide text-primary">{p.brand.name}</p>}
          <h1 className="mt-1 font-display text-4xl font-extrabold leading-tight sm:text-5xl">{p.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-muted">
            <span className="badge bg-surface-2 text-ink">{p.age.label}</span>
            {p.rating && (
              <a href="#reviews" className="font-semibold hover:underline">
                ★ <span className="num">{p.rating.avg.toFixed(1)}</span> · {t("reviewsCount", { n: p.rating.count })}
              </a>
            )}
          </p>
        </div>
        {p.short && <p className="text-lg leading-relaxed text-ink/85">{p.short}</p>}

        <div className="flex items-end gap-3">
          <p className="num font-display text-4xl font-extrabold">{money(price, locale)}</p>
          {was && was > price && (
            <>
              <p className="num pb-1 text-lg text-muted line-through" aria-hidden="true">
                {money(was, locale)}
              </p>
              <span className="sr-only">{t("was", { price: money(was, locale) })}</span>
              <span className="badge mb-2 bg-accent text-accent-ink">{t("save", { price: money(was - price, locale) })}</span>
            </>
          )}
        </div>

        {p.variants.length > 1 && (
          <fieldset>
            <legend className="mb-2 font-semibold">
              {t("colour")}: <span className="font-normal">{v?.name}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {p.variants.map((x) => {
                const color = x.options?.color;
                const selected = x.id === variantId;
                return (
                  <label key={x.id} className={`relative flex min-h-12 cursor-pointer items-center gap-2 rounded-full py-1.5 pe-4 ps-1.5 ring-2 transition ${selected ? "bg-surface ring-primary" : "bg-surface ring-line hover:ring-ink/30"} ${x.inStock ? "" : "opacity-60"}`}>
                    <input type="radio" name="variant" value={x.id} checked={selected} onChange={() => choose(x.id)} className="sr-only" aria-label={x.inStock ? x.name : `${x.name}, ${t("soldOut")}`} />
                    <span className="size-9 rounded-full shadow-inner ring-1 ring-black/10" style={{ background: color ?? "var(--c-surface2)" }} aria-hidden="true" />
                    <span className="text-sm font-semibold">
                      {x.name}
                      {!x.inStock && <span className="block text-xs font-normal text-muted">{t("soldOut")}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        <p className={`font-semibold ${inStock ? "text-[color-mix(in_srgb,#2f9e44_60%,var(--c-ink))]" : "text-accent"}`} role="status">
          {!inStock ? t("soldOut") : fewLeft !== null ? t("fewLeft", { n: fewLeft }) : t("inStock")}
        </p>

        <div className="flex flex-wrap items-stretch gap-3">
          {inStock && (
            <div className="inline-flex items-center rounded-full bg-surface ring-2 ring-line" role="group" aria-label={t("quantity")}>
              <button type="button" className="grid size-12 place-items-center rounded-full text-xl font-bold hover:bg-surface-2 disabled:opacity-40" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label={t("less")}>
                −
              </button>
              <span className="num w-10 text-center text-lg font-bold" aria-live="polite">
                {quantity}
              </span>
              <button type="button" className="grid size-12 place-items-center rounded-full text-xl font-bold hover:bg-surface-2 disabled:opacity-40" onClick={() => setQuantity((q) => Math.min(fewLeft ?? 20, q + 1))} disabled={quantity >= (fewLeft ?? 20)} aria-label={t("more")}>
                +
              </button>
            </div>
          )}
          <button type="button" className="btn btn-primary min-h-14 flex-1 text-lg" disabled={!inStock || !v || busy} onClick={() => v && add(locale, { variantId: v.id, quantity }, t("added"), t("errorGeneric"))}>
            <CartIcon /> {busy ? t("adding") : inStock ? t("addToCart") : t("soldOut")}
          </button>
          <SaveButton productId={p.id} name={p.name} className="relative min-h-14 !size-14 ring-2 ring-line" />
        </div>
        {settings.checkout.whatsappOrdering && whatsapp && (
          <a href={`https://wa.me/${whatsapp.replace(/\D/g, "").replace(/^0/, "972")}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener" className="btn btn-ghost w-full">
            <WhatsappIcon /> {t("payWhatsapp")}
          </a>
        )}
        <ul className="grid gap-2 rounded-toy bg-surface-2 p-4 text-sm">
          <li>🚚 {t("deliveryNote")}</li>
          <li>↩ {t("returnsNote", { days: p.returnDays })}</li>
          {p.giftWrap && <li>🎁 {t("giftWrapAvailable", { price: money(p.giftWrap.priceMinor, locale) })}</li>}
        </ul>
      </div>
    </div>
  );
}
