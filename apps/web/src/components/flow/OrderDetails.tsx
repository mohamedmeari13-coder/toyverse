"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { date, dateTime, href, money, posterUrl, whatsappLink } from "@/lib/format";
import { postTo } from "@/lib/orders-local";
import { useSite } from "@/lib/site";
import type { OrderView } from "@/lib/types";
import { CheckIcon, PhoneIcon, WhatsappIcon } from "../store/Icons";

/** An order as its buyer sees it: where it is, what is in it, what was paid, and its receipt. */
export function OrderDetails({ order: o, orderKey }: { order: OrderView; orderKey: string | null }) {
  const { t, locale, settings } = useSite();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const store = settings.store;
  const tot = o.totals;
  const row = "flex justify-between gap-4";

  const pay = async () => {
    setPaying(true);
    setError(null);
    try {
      const next = await api<{ kind: "redirect"; url: string } | { kind: "post"; url: string; fields: Record<string, string> }>(`/orders/${o.number}/pay`, { method: "POST", body: { key: orderKey ?? undefined }, locale });
      if (next.kind === "redirect") location.assign(next.url);
      else postTo(next.url, next.fields);
    } catch (e) {
      setPaying(false);
      setError(e instanceof ApiError && e.status === 429 ? t("tooMany") : e instanceof ApiError ? e.message : t("errorGeneric"));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        {o.canPay && (
          <div className="card space-y-3 border-2 border-pop p-5" role="status">
            <p className="font-display text-xl font-bold">{t("awaitingPayment")}</p>
            {o.expiresAt && <p className="text-muted">{t("payBy", { time: dateTime(o.expiresAt, locale) })}</p>}
            {error && <p className="font-semibold text-accent">{error}</p>}
            <button type="button" className="btn btn-primary" onClick={pay} disabled={paying}>
              {t("payNow")} · <span className="num">{money(tot.totalMinor, locale)}</span>
            </button>
          </div>
        )}

        <section className="card p-5" aria-labelledby="timeline">
          <h2 id="timeline" className="font-display text-xl font-extrabold">
            {t("orderStatus")}: <span className="text-primary">{o.statusLabel}</span>
          </h2>
          <ol className="mt-5 space-y-0">
            {o.timeline.map((s, i) => (
              <li key={s.status} className="relative flex gap-4 pb-6 last:pb-0">
                {i < o.timeline.length - 1 && <span className={`absolute start-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${s.done ? "bg-primary" : "bg-line"}`} aria-hidden="true" />}
                <span className={`grid size-8 shrink-0 place-items-center rounded-full ${s.done ? "bg-primary text-primary-ink" : "bg-surface-2 text-muted ring-2 ring-line"}`}>{s.done ? <CheckIcon className="size-4" /> : <span className="num text-sm">{i + 1}</span>}</span>
                <span className="pt-1">
                  <span className={`block font-semibold ${s.done ? "" : "text-muted"}`}>{s.label}</span>
                  {s.at && <span className="block text-sm text-muted">{dateTime(s.at, locale)}</span>}
                </span>
              </li>
            ))}
          </ol>
          {o.eta && o.fulfilment === "DELIVERY" && !["COMPLETED", "CANCELLED", "REFUNDED"].includes(o.status) && <p className="mt-4 rounded-xl bg-surface-2 p-3 text-sm font-semibold">{t("orderEta", { min: o.eta.min, max: o.eta.max })}</p>}
          {o.courier && o.trackingCode && <p className="mt-2 text-sm">{t("courierTracking", { courier: o.courier, code: o.trackingCode })}</p>}
        </section>

        <section className="card p-5" aria-labelledby="items">
          <h2 id="items" className="font-display text-xl font-extrabold">
            {t("orderItems")}
          </h2>
          <ul className="mt-3 divide-y divide-line">
            {o.items.map((it, i) => {
              const img = it.image ?? posterUrl(it.toy);
              return (
                <li key={i} className="flex items-center gap-3 py-3">
                  {img ? <img src={img} alt="" width={64} height={64} className="size-16 rounded-xl bg-surface-2 object-contain p-1" /> : <span className="size-16 rounded-xl bg-surface-2" />}
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{it.name}</span>
                    <span className="block text-sm text-muted">
                      {it.variant && `${it.variant} · `}
                      <span className="num">
                        {it.quantity} × {money(it.unitMinor, locale)}
                      </span>
                    </span>
                  </span>
                  <span className="num font-bold">{money(it.totalMinor, locale)}</span>
                </li>
              );
            })}
          </ul>
          <dl className="mt-3 space-y-1.5 border-t border-line pt-3">
            <div className={row}>
              <dt>{t("subtotal")}</dt>
              <dd className="num">{money(tot.subtotalMinor, locale)}</dd>
            </div>
            {tot.discountMinor > 0 && (
              <div className={row}>
                <dt>
                  {t("discount")}
                  {o.couponCode ? ` (${o.couponCode})` : ""}
                </dt>
                <dd className="num">−{money(tot.discountMinor, locale)}</dd>
              </div>
            )}
            {o.fulfilment === "DELIVERY" && (
              <div className={row}>
                <dt>{t("delivery")}</dt>
                <dd className="num">{tot.deliveryMinor ? money(tot.deliveryMinor, locale) : t("deliveryFree")}</dd>
              </div>
            )}
            {tot.codFeeMinor > 0 && (
              <div className={row}>
                <dt>{t("codFee")}</dt>
                <dd className="num">{money(tot.codFeeMinor, locale)}</dd>
              </div>
            )}
            {tot.giftWrapMinor > 0 && (
              <div className={row}>
                <dt>{t("giftWrap")}</dt>
                <dd className="num">{money(tot.giftWrapMinor, locale)}</dd>
              </div>
            )}
            {tot.giftCardMinor > 0 && (
              <div className={row}>
                <dt>{t("giftCardUsed")}</dt>
                <dd className="num">−{money(tot.giftCardMinor, locale)}</dd>
              </div>
            )}
            <div className={`${row} border-t border-line pt-2 text-lg font-extrabold`}>
              <dt>{t("total")}</dt>
              <dd className="num">{money(tot.totalMinor, locale)}</dd>
            </div>
            <p className="text-xs text-muted">{t("vatIncluded", { vat: money(tot.vatMinor, locale) })}</p>
          </dl>
        </section>
      </div>

      <aside className="space-y-4">
        <div className="card space-y-3 p-5 text-sm">
          <p className="text-muted">{t("orderPlacedOn", { date: date(o.createdAt, locale) })}</p>
          <div>
            <p className="font-bold">{o.fulfilment === "PICKUP" ? t("orderPickupAt") : t("orderDeliveryTo")}</p>
            {o.fulfilment === "PICKUP" && o.pickup ? (
              <p>
                {o.pickup.name}
                <br />
                {o.pickup.address}
                {o.pickup.hours && (
                  <>
                    <br />
                    <span className="text-muted">{t("pickupHours", { hours: o.pickup.hours })}</span>
                  </>
                )}
              </p>
            ) : (
              o.address && (
                <p>
                  {o.name}
                  <br />
                  {[o.address.street, o.address.building].filter(Boolean).join(" ")}
                  {o.address.apartment ? `/${o.address.apartment}` : ""}, {o.address.city}
                </p>
              )
            )}
          </div>
          <div>
            <p className="font-bold">{t("orderPayment")}</p>
            <p>{o.paymentLabel}</p>
          </div>
          {o.giftWrap && <p>🎁 {o.giftMessage ? `“${o.giftMessage}”` : t("giftWrap")}</p>}
          {o.invoices.length > 0 && (
            <div>
              <p className="font-bold">{t("invoice")}</p>
              {o.invoices.map((inv) => (
                <a key={inv.number} href={`${href(locale, `/orders/${o.number}/receipt`)}?n=${encodeURIComponent(inv.number)}${orderKey ? `&key=${encodeURIComponent(orderKey)}` : ""}`} className="block font-semibold text-primary underline" target="_blank" rel="noopener">
                  {t("downloadInvoice")} <span className="num">{inv.number}</span>
                </a>
              ))}
            </div>
          )}
        </div>
        <div className="card space-y-3 p-5 text-sm">
          <p>{t("needHelp")}</p>
          <div className="flex flex-wrap gap-2">
            {store.phone && (
              <a href={`tel:${store.phone}`} className="btn btn-ghost btn-sm">
                <PhoneIcon className="size-4" /> {t("callShop")}
              </a>
            )}
            {store.whatsapp && (
              <a href={whatsappLink(store.whatsapp, `${t("orderNumber")} ${o.number}`)} className="btn btn-ghost btn-sm" target="_blank" rel="noopener">
                <WhatsappIcon className="size-4" /> {t("whatsappShop")}
              </a>
            )}
          </div>
          <Link href={href(locale, "/products")} className="block font-semibold text-primary underline">
            {t("continueShopping")}
          </Link>
        </div>
      </aside>
    </div>
  );
}
