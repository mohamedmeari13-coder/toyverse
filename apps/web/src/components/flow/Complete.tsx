"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { orderKey } from "@/lib/orders-local";
import { useSite } from "@/lib/site";
import type { OrderView } from "@/lib/types";
import { OrderDetails } from "./OrderDetails";

/** After checkout, and where payment pages send the shopper back (?order=…&failed=1). */
export function Complete() {
  const { t, locale } = useSite();
  const sp = useSearchParams();
  const number = sp.get("order") ?? "";
  const failed = sp.get("failed") === "1";
  const cancelled = sp.get("cancelled") === "1";
  const whatsapp = sp.get("whatsapp") === "1";
  const [order, setOrder] = useState<OrderView | null>(null);
  const [key, setKey] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!/^[A-Z]{2}-\d{4,9}$/.test(number)) {
      setMissing(true);
      return;
    }
    const k = orderKey(number);
    setKey(k);
    let tries = 0;
    let stop = false;
    const load = async () => {
      try {
        const o = await api<OrderView>(`/orders/${number}${k ? `?key=${encodeURIComponent(k)}` : ""}`, { locale });
        if (stop) return;
        setOrder(o);
        // A card payment may take a few seconds to be confirmed by the payment company.
        if (o.status === "PENDING_PAYMENT" && o.paymentMethod === "ONLINE" && !failed && !cancelled && ++tries < 8) setTimeout(load, 2500);
      } catch {
        if (!stop) setMissing(true);
      }
    };
    void load();
    return () => {
      stop = true;
    };
  }, [number, locale, failed, cancelled]);

  if (missing)
    return (
      <div className="card p-8 text-center">
        <p className="font-display text-2xl font-bold">{t("orderNotFound")}</p>
      </div>
    );
  if (!order) return <p className="text-muted">{t("loading")}</p>;
  const paid = order.status !== "PENDING_PAYMENT";
  return (
    <div className="space-y-6">
      <header className="card dots relative overflow-hidden p-6 text-center sm:p-10">
        <img src={paid || order.paymentMethod !== "ONLINE" ? "/library/gift-box--green.webp" : "/library/gift-box--blue.webp"} alt="" width={140} height={140} className="pop-in mx-auto size-28 object-contain" />
        <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">{failed || cancelled ? t("awaitingPayment") : t("thanksTitle")}</h1>
        <p className="num mt-2 text-lg font-bold">{t("thanksNumber", { number: order.number })}</p>
        {failed && <p className="mt-3 font-semibold text-accent">{t("paymentDeclined")}</p>}
        {cancelled && <p className="mt-3 font-semibold text-accent">{t("paymentCancelled")}</p>}
        {!failed && !cancelled && order.status === "PENDING_PAYMENT" && order.paymentMethod === "ONLINE" && <p className="mt-3 text-muted">{t("paymentPending")}</p>}
        {whatsapp && <p className="mt-3 font-semibold">{t("orderOpenWhatsapp")}</p>}
        <p className="mx-auto mt-3 max-w-lg text-sm text-muted">{t("thanksSaveLink")}</p>
      </header>
      <OrderDetails order={order} orderKey={key} />
    </div>
  );
}
