"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { api, ApiError, newIdempotencyKey } from "@/lib/client-api";
import { href, money, posterUrl } from "@/lib/format";
import { postTo, rememberOrder } from "@/lib/orders-local";
import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import type { Account, Cart, DeliveryOptions, PaymentMethod, PlacedOrder, Quote } from "@/lib/types";
import type { MessageKey } from "@/lib/messages";
import { CartTotals } from "./CartParts";
import { CouponBox } from "./CouponBox";

const ISSUE_TEXT: Record<string, MessageKey> = {
  delivery_off: "issueDeliveryOff",
  no_delivery_to_city: "noDeliveryCity",
  pickup_off: "issuePickupOff",
  pickup_unknown: "issuePickupUnknown",
  gift_card_invalid: "giftCardInvalid",
  payment_method_unavailable: "issuePayment",
  cart_empty: "cartEmpty",
  stock_changed: "stockChanged",
  sign_in_required: "issueSignIn",
};

interface Form {
  name: string;
  phone: string;
  email: string;
  fulfilment: "DELIVERY" | "PICKUP";
  city: string;
  street: string;
  building: string;
  apartment: string;
  addressNotes: string;
  pickupLocationId: string;
  paymentMethod: PaymentMethod | "";
  provider: string;
  giftCardCode: string;
  giftWrap: boolean;
  giftMessage: string;
  notes: string;
  marketingOptIn: boolean;
  agree: boolean;
}

/**
 * Checkout on one page: who, how it reaches them, how they pay. Every total comes from the server's
 * quote (the same code that prices the order), refreshed as the choices change.
 */
export function Checkout({ delivery }: { delivery: DeliveryOptions }) {
  const { t, locale, settings } = useSite();
  const router = useRouter();
  const id = useId();
  const cart = useShop((s) => s.cart);
  const setCart = useShop((s) => s.setCart);
  const co = settings.checkout;
  const [f, setF] = useState<Form>({
    name: "",
    phone: "",
    email: "",
    fulfilment: co.delivery ? "DELIVERY" : "PICKUP",
    city: "",
    street: "",
    building: "",
    apartment: "",
    addressNotes: "",
    pickupLocationId: delivery.pickups[0]?.id ?? "",
    paymentMethod: "",
    provider: "",
    giftCardCode: "",
    giftWrap: false,
    giftMessage: "",
    notes: "",
    marketingOptIn: false,
    agree: false,
  });
  const [giftCard, setGiftCard] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState(false);
  const idem = useRef<string>(newIdempotencyKey());
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  // A signed-in customer's details and default address.
  useEffect(() => {
    api<{ customer: Account | null }>("/account", { locale })
      .then(({ customer }) => {
        if (!customer) return;
        const a = customer.addresses.find((x) => x.isDefault) ?? customer.addresses[0];
        setF((x) => ({ ...x, name: x.name || customer.name, phone: x.phone || customer.phone || "", email: x.email || customer.email, ...(a && !x.city ? { city: a.city, street: a.street, building: a.building, apartment: a.apartment ?? "", addressNotes: a.notes ?? "" } : {}) }));
      })
      .catch(() => undefined);
  }, [locale]);

  const quoteBody = useMemo(
    () => ({
      fulfilment: f.fulfilment,
      address: f.fulfilment === "DELIVERY" && f.city.trim().length >= 2 ? { city: f.city.trim() } : undefined,
      pickupLocationId: f.fulfilment === "PICKUP" ? f.pickupLocationId || undefined : undefined,
      paymentMethod: f.paymentMethod || undefined,
      giftCardCode: giftCard || undefined,
      giftWrap: f.giftWrap,
    }),
    [f.fulfilment, f.city, f.pickupLocationId, f.paymentMethod, giftCard, f.giftWrap],
  );

  const refresh = useCallback(async () => {
    try {
      const q = await api<Quote>("/checkout/quote", { method: "POST", body: quoteBody, locale });
      setQuote(q);
      // Keep a payment method that is offered; else take the first.
      setF((x) => (x.paymentMethod && q.methods.includes(x.paymentMethod as PaymentMethod) ? x : { ...x, paymentMethod: q.methods[0] ?? "" }));
      setF((x) => (x.provider || !q.providers[0] ? x : { ...x, provider: q.providers[0].code }));
    } catch {
      /* the next change asks again */
    }
  }, [quoteBody, locale]);

  useEffect(() => {
    const timer = setTimeout(refresh, 250);
    return () => clearTimeout(timer);
  }, [refresh, cart?.totals.subtotalMinor, cart?.coupon?.code]);

  const cities = useMemo(() => {
    const all = delivery.zones.flatMap((z) => z.cities);
    const script = locale === "ar" ? /[؀-ۿ]/ : locale === "he" ? /[֐-׿]/ : /^[A-Za-z]/;
    return [...new Set(all.filter((c) => script.test(c)))].sort((a, b) => a.localeCompare(b, locale));
  }, [delivery.zones, locale]);

  if (!cart) return <p className="text-muted">{t("loading")}</p>;
  // Placed: the cart is already empty while the next page loads, so say what is happening instead.
  if (placed)
    return (
      <p className="card p-12 text-center font-display text-2xl font-bold" role="status">
        {t("placing")}
      </p>
    );
  if (cart.lines.length === 0)
    return (
      <div className="card grid place-items-center gap-4 p-12 text-center">
        <p className="font-display text-2xl font-bold">{t("cartEmpty")}</p>
        <Link href={href(locale, "/products")} className="btn btn-primary">
          {t("continueShopping")}
        </Link>
      </div>
    );

  const blocking = (quote?.issues ?? []).filter((i) => i !== "stock_changed" && !(i === "no_delivery_to_city" && !f.city));
  const online = f.paymentMethod === "ONLINE" && (quote?.totals.totalMinor ?? 1) > 0;

  const validate = () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = t("required");
    if (!/^(\+?972|0)?[\d\s-]{8,13}$/.test(f.phone.trim())) e.phone = t("phoneRule");
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = t("fixFields");
    if (f.fulfilment === "DELIVERY") {
      if (f.city.trim().length < 2) e.city = t("required");
      if (f.street.trim().length < 2) e.street = t("required");
      if (!f.building.trim()) e.building = t("required");
    }
    if (!f.agree) e.agree = t("required");
    setErrors(e);
    return e;
  };

  const submit = async () => {
    const e = validate();
    if (Object.keys(e).length) {
      setProblem(t("fixFields"));
      document.getElementById(`${id}-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const order = await api<PlacedOrder>("/checkout", {
        method: "POST",
        idempotencyKey: idem.current,
        locale,
        body: {
          fulfilment: f.fulfilment,
          address: f.fulfilment === "DELIVERY" ? { city: f.city.trim(), street: f.street.trim(), building: f.building.trim(), apartment: f.apartment.trim() || undefined, notes: f.addressNotes.trim() || undefined } : undefined,
          pickupLocationId: f.fulfilment === "PICKUP" ? f.pickupLocationId : undefined,
          paymentMethod: f.paymentMethod,
          provider: online ? f.provider || undefined : undefined,
          giftCardCode: giftCard || undefined,
          giftWrap: f.giftWrap || undefined,
          giftMessage: f.giftWrap && f.giftMessage.trim() ? f.giftMessage.trim() : undefined,
          notes: f.notes.trim() || undefined,
          contact: { name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim() || undefined },
          marketingOptIn: f.marketingOptIn || undefined,
        },
      });
      rememberOrder(order.number, order.key);
      setPlaced(true);
      // The cart is now an order: start a fresh one.
      api<Cart>("/cart", { locale })
        .then(setCart)
        .catch(() => undefined);
      const next = order.next;
      if (next.kind === "redirect") location.assign(next.url);
      else if (next.kind === "post") postTo(next.url, next.fields);
      else {
        if (next.kind === "whatsapp" && next.url) window.open(next.url, "_blank", "noopener");
        router.push(`${href(locale, "/checkout/complete")}?order=${encodeURIComponent(order.number)}${next.kind === "whatsapp" ? "&whatsapp=1" : ""}`);
      }
    } catch (err) {
      idem.current = newIdempotencyKey();
      setBusy(false);
      if (err instanceof ApiError) {
        const key = ISSUE_TEXT[err.code];
        if (err.code === "stock_changed") {
          api<Cart>("/cart", { locale })
            .then(setCart)
            .catch(() => undefined);
        }
        const fields = (err.details ?? []).map((d) => d.path).join(" ");
        setProblem(err.status === 429 ? t("tooMany") : err.code === "invalid_input" ? (fields.includes("phone") ? t("phoneRule") : t("fixFields")) : key ? t(key) : err.code.startsWith("coupon_") ? t("couponInvalid") : err.code === "below_minimum" ? t("minOrder", { price: money(cart.minOrderMinor, locale) }) : err.message || t("errorGeneric"));
      } else setProblem(t("errorGeneric"));
      void refresh();
    }
  };

  const section = "card space-y-4 p-5 sm:p-6";
  const h2 = "flex items-center gap-3 font-display text-xl font-extrabold";
  const n = (k: number) => <span className="grid size-8 place-items-center rounded-full bg-primary text-sm text-primary-ink">{k}</span>;
  const field = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="field" htmlFor={`${id}-${k}`}>
      <span>{label}</span>
      <input id={`${id}-${k}`} value={String(f[k])} onChange={(e) => set(k, e.target.value as never)} className="input" aria-invalid={Boolean(errors[k])} aria-describedby={errors[k] ? `${id}-${k}-e` : undefined} {...props} />
      {errors[k] && (
        <span id={`${id}-${k}-e`} className="text-sm font-semibold text-accent">
          {errors[k]}
        </span>
      )}
    </label>
  );
  const radio = "flex cursor-pointer items-start gap-3 rounded-2xl p-4 ring-2 transition has-[:checked]:bg-primary/8 has-[:checked]:ring-primary ring-line";
  const methodText: Record<PaymentMethod, [MessageKey, MessageKey]> = { ONLINE: ["payOnline", "payOnlineHint"], COD: ["payCod", "payCodHint"], IN_STORE: ["payInStore", "payInStoreHint"], WHATSAPP: ["payWhatsapp", "payWhatsappHint"] };
  const zone = quote?.delivery;

  return (
    <form
      noValidate
      className="grid gap-8 lg:grid-cols-[1fr_25rem]"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="space-y-6">
        <section className={section} aria-labelledby={`${id}-s1`}>
          <h2 id={`${id}-s1`} className={h2}>
            {n(1)} {t("stepContact")}
          </h2>
          <p className="text-sm text-muted">
            <Link href={`${href(locale, "/account/login")}?next=${encodeURIComponent(href(locale, "/checkout"))}`} className="font-semibold text-primary underline">
              {t("checkoutSignIn")}
            </Link>
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("name", t("name"), { autoComplete: "name", required: true, maxLength: 100 })}
            <div>
              {field("phone", t("phone"), { autoComplete: "tel", inputMode: "tel", required: true, dir: "ltr", maxLength: 30, placeholder: "050-123-4567" })}
              {!errors.phone && <p className="mt-1 text-xs text-muted">{t("phoneHint")}</p>}
            </div>
          </div>
          {field("email", `${t("email")} (${t("optional")})`, { type: "email", autoComplete: "email", dir: "ltr", maxLength: 200 })}
        </section>

        <section className={section} aria-labelledby={`${id}-s2`}>
          <h2 id={`${id}-s2`} className={h2}>
            {n(2)} {t("stepFulfilment")}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
            {co.delivery && (
              <label className={radio}>
                <input type="radio" name="fulfilment" checked={f.fulfilment === "DELIVERY"} onChange={() => set("fulfilment", "DELIVERY")} className="mt-1 size-5" />
                <span className="font-semibold">{t("deliveryOption")}</span>
              </label>
            )}
            {co.pickup && delivery.pickups.length > 0 && (
              <label className={radio}>
                <input type="radio" name="fulfilment" checked={f.fulfilment === "PICKUP"} onChange={() => set("fulfilment", "PICKUP")} className="mt-1 size-5" />
                <span className="font-semibold">{t("pickupOption")}</span>
              </label>
            )}
          </div>
          {f.fulfilment === "DELIVERY" ? (
            <div className="space-y-4">
              <div>
                {field("city", t("city"), { autoComplete: "address-level2", list: `${id}-cities`, required: true, maxLength: 60, placeholder: t("chooseCity") })}
                <datalist id={`${id}-cities`}>
                  {cities.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                {zone && (
                  <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-sm font-semibold" role="status">
                    {zone.feeMinor === 0 || quote?.totals.freeDelivery ? t("zoneFree", { zone: zone.zone, min: zone.etaDaysMin, max: zone.etaDaysMax }) : t("zoneFee", { zone: zone.zone, price: money(zone.feeMinor, locale), min: zone.etaDaysMin, max: zone.etaDaysMax })}
                    {zone.freeOverMinor && !quote?.totals.freeDelivery && quote ? <span className="block font-normal text-muted">{t("freeDeliveryLeft", { price: money(Math.max(0, zone.freeOverMinor - (quote.totals.subtotalMinor - quote.totals.discountMinor)), locale), zone: zone.zone })}</span> : null}
                  </p>
                )}
                {quote?.issues.includes("no_delivery_to_city") && f.city.length >= 2 && (
                  <p className="mt-2 text-sm font-semibold text-accent" role="alert">
                    {t("noDeliveryCity")}
                  </p>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-[1fr_7rem_7rem]">
                {field("street", t("street"), { autoComplete: "address-line1", required: true, maxLength: 80 })}
                {field("building", t("building"), { required: true, maxLength: 10, inputMode: "numeric" })}
                {field("apartment", t("apartment"), { maxLength: 10 })}
              </div>
              {field("addressNotes", t("deliveryNotes"), { maxLength: 300 })}
            </div>
          ) : (
            <div className="space-y-3" role="radiogroup" aria-label={t("pickupOption")}>
              {delivery.pickups.map((p) => (
                <label key={p.id} className={radio}>
                  <input type="radio" name="pickup" checked={f.pickupLocationId === p.id} onChange={() => set("pickupLocationId", p.id)} className="mt-1 size-5" />
                  <span>
                    <span className="block font-semibold">{p.name}</span>
                    <span className="block text-sm text-muted">{p.address}</span>
                    {p.hours && <span className="block text-sm text-muted">{t("pickupHours", { hours: p.hours })}</span>}
                  </span>
                </label>
              ))}
            </div>
          )}
        </section>

        <section className={section} aria-labelledby={`${id}-s3`}>
          <h2 id={`${id}-s3`} className={h2}>
            {n(3)} {t("stepPayment")}
          </h2>
          <div className="space-y-3" role="radiogroup">
            {(quote?.methods ?? []).map((m) => (
              <label key={m} className={radio}>
                <input type="radio" name="pay" checked={f.paymentMethod === m} onChange={() => set("paymentMethod", m)} className="mt-1 size-5" />
                <span>
                  <span className="block font-semibold">{t(methodText[m][0])}</span>
                  <span className="block text-sm text-muted">{t(methodText[m][1])}</span>
                </span>
              </label>
            ))}
          </div>
          {online && (quote?.providers.length ?? 0) > 1 && (
            <label className="field" htmlFor={`${id}-provider`}>
              <span>{t("provider")}</span>
              <select id={`${id}-provider`} className="input" value={f.provider} onChange={(e) => set("provider", e.target.value)}>
                {quote!.providers.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor={`${id}-gc`} className="text-sm font-semibold">
                {t("giftCardLabel")}
              </label>
              <div className="flex gap-2">
                <input id={`${id}-gc`} value={f.giftCardCode} onChange={(e) => set("giftCardCode", e.target.value.toUpperCase())} className="input !min-h-11 uppercase" autoComplete="off" spellCheck={false} dir="ltr" />
                <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={() => setGiftCard(f.giftCardCode.trim())}>
                  {t("giftCardCheck")}
                </button>
              </div>
              {giftCard && quote?.giftCard && <p className="text-sm font-semibold">{t("giftCardBalance", { price: money(quote.giftCard.balanceMinor, locale) })}</p>}
              {giftCard && quote?.issues.includes("gift_card_invalid") && <p className="text-sm font-semibold text-accent">{t("giftCardInvalid")}</p>}
            </div>
            <CouponBox onChange={refresh} />
          </div>
          {co.giftWrap && quote?.giftWrap && (
            <div className="space-y-3 border-t border-line pt-4">
              <label className="flex items-center gap-3 font-semibold">
                <input type="checkbox" checked={f.giftWrap} onChange={(e) => set("giftWrap", e.target.checked)} className="size-5" />
                🎁 {t("addGiftWrap", { price: money(quote.giftWrap.priceMinor, locale) })}
              </label>
              {f.giftWrap && (
                <label className="field" htmlFor={`${id}-gm`}>
                  <span>{t("giftMessage")}</span>
                  <textarea id={`${id}-gm`} value={f.giftMessage} onChange={(e) => set("giftMessage", e.target.value)} maxLength={300} className="input" />
                </label>
              )}
            </div>
          )}
          <label className="field border-t border-line pt-4" htmlFor={`${id}-notes`}>
            <span>
              {t("orderNotes")}
            </span>
            <textarea id={`${id}-notes`} value={f.notes} onChange={(e) => set("notes", e.target.value)} maxLength={500} className="input" />
          </label>
        </section>
      </div>

      <aside className="h-fit space-y-4 lg:sticky lg:top-32">
        <div className="card space-y-4 p-5">
          <ul className="space-y-3">
            {(quote?.lines ?? cart.lines).map((l) => {
              const img = l.image?.url ?? posterUrl(l.toy);
              return (
                <li key={l.key} className="flex items-center gap-3">
                  <span className="relative shrink-0">
                    {img ? <img src={img} alt="" width={56} height={56} className="size-14 rounded-xl bg-surface-2 object-contain p-1" /> : <span className="block size-14 rounded-xl bg-surface-2" />}
                    <span className="num absolute -top-1.5 -end-1.5 grid size-6 place-items-center rounded-full bg-ink text-xs font-bold text-bg">{l.quantity}</span>
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-semibold">{l.name}</span>
                    {l.variantName && <span className="block text-muted">{l.variantName}</span>}
                    {l.issue && <span className="block font-semibold text-accent">{t(l.issue === "reduced" ? "lineReduced" : l.issue === "out_of_stock" ? "lineSoldOut" : "lineUnavailable", { n: l.available })}</span>}
                  </span>
                  <span className="num text-sm font-bold">{money(l.totalMinor, locale)}</span>
                </li>
              );
            })}
          </ul>
          <CartTotals totals={quote?.totals ?? cart.totals} deliveryKnown={f.fulfilment === "PICKUP" || Boolean(zone)} pickup={f.fulfilment === "PICKUP"} />
        </div>
        <div className="card space-y-4 p-5">
          <label className="flex items-start gap-3 text-sm">
            <input id={`${id}-agree`} type="checkbox" checked={f.agree} onChange={(e) => set("agree", e.target.checked)} className="mt-0.5 size-5 shrink-0" aria-invalid={Boolean(errors.agree)} />
            <span>
              {t("agreeTerms", { terms: "\u0001", returns: "\u0002" })
                .split(/(\u0001|\u0002)/)
                .map((part, i) =>
                  part === "\u0001" ? (
                    <Link key={i} href={href(locale, "/info/terms")} target="_blank" className="font-semibold text-primary underline">
                      {t("termsLink")}
                    </Link>
                  ) : part === "\u0002" ? (
                    <Link key={i} href={href(locale, "/info/returns")} target="_blank" className="font-semibold text-primary underline">
                      {t("returnsLink")}
                    </Link>
                  ) : (
                    part
                  ),
                )}
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-muted">
            <input type="checkbox" checked={f.marketingOptIn} onChange={(e) => set("marketingOptIn", e.target.checked)} className="mt-0.5 size-5 shrink-0" />
            {t("marketingOptIn")}
          </label>
          {(problem || blocking.length > 0) && (
            <div role="alert" className="rounded-xl bg-accent/10 p-3 text-sm font-semibold text-accent">
              {problem ?? blocking.map((i) => (ISSUE_TEXT[i] ? t(ISSUE_TEXT[i]!) : i === "below_minimum" ? t("minOrder", { price: money(cart.minOrderMinor, locale) }) : i.startsWith("coupon_") ? t("couponInvalid") : i)).join(" ")}
            </div>
          )}
          <button type="submit" className="btn btn-primary min-h-14 w-full text-lg" disabled={busy || !quote}>
            {busy ? t("placing") : online ? t("placeAndPay") : t("placeOrder")} {quote && <span className="num">· {money(quote.totals.totalMinor, locale)}</span>}
          </button>
          <p className="text-center text-xs text-muted">🔒 {t("secureNote")}</p>
        </div>
      </aside>
    </form>
  );
}
