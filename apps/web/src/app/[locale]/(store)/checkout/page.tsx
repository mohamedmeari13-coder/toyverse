import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { Checkout } from "@/components/flow/Checkout";
import { t } from "@/lib/messages";
import { apiGet } from "@/lib/server-api";
import type { DeliveryOptions } from "@/lib/types";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: t(locale, "checkoutTitle"), robots: { index: false } } : {};
}

export default async function CheckoutPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const delivery = await apiGet<DeliveryOptions>("/api/v1/delivery", { locale, revalidate: 60 });
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 font-display text-4xl font-extrabold">{t(locale, "checkoutTitle")}</h1>
      <Checkout delivery={delivery} />
    </div>
  );
}
