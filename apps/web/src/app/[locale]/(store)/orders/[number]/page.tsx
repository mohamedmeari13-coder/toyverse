import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import Link from "next/link";
import { OrderDetails } from "@/components/flow/OrderDetails";
import { RecallOrder } from "@/components/flow/RecallOrder";
import { href } from "@/lib/format";
import { t } from "@/lib/messages";
import { ApiError, apiGet } from "@/lib/server-api";
import type { OrderView } from "@/lib/types";

type Props = { params: Promise<{ locale: string; number: string }>; searchParams: Promise<{ key?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, number } = await params;
  return { title: isLocale(locale) ? `${t(locale, "orderNumber")} ${number}` : number, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function OrderPage({ params, searchParams }: Props) {
  const { locale, number } = await params;
  if (!isLocale(locale) || !/^[A-Z]{2}-\d{4,9}$/.test(number)) notFound();
  const { key } = await searchParams;
  let order: OrderView | null = null;
  try {
    order = await apiGet<OrderView>(`/api/v1/orders/${number}`, { locale, session: true, query: { key: key?.slice(0, 64) } });
  } catch (e) {
    if (!(e instanceof ApiError) || ![401, 403, 404].includes(e.status)) throw e;
  }
  if (!order)
    return (
      <div className="container-page py-12">
        {!key && <RecallOrder number={number} />}
        <div className="card mx-auto grid max-w-xl justify-items-center gap-4 p-8 text-center">
          <h1 className="font-display text-2xl font-bold">{t(locale, "orderFind")}</h1>
          <p className="text-muted">{t(locale, "trackIntro")}</p>
          <Link href={`${href(locale, "/track")}?number=${encodeURIComponent(number)}`} className="btn btn-primary">
            {t(locale, "trackTitle")}
          </Link>
        </div>
      </div>
    );
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 font-display text-3xl font-extrabold sm:text-4xl">
        {t(locale, "orderNumber")} <span className="num">{order.number}</span>
      </h1>
      <OrderDetails order={order} orderKey={key ?? null} />
    </div>
  );
}
