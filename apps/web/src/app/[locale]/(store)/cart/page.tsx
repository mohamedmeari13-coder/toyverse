import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { CartView } from "@/components/flow/CartView";
import { t } from "@/lib/messages";
import { apiGet } from "@/lib/server-api";
import type { Cart } from "@/lib/types";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: t(locale, "cartTitle"), robots: { index: false } } : {};
}

export default async function CartPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  // Read on the server, so the cart arrives with the page instead of popping in after it.
  const cart = await apiGet<Cart>("/api/v1/cart", { locale, session: true }).catch(() => null);
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 font-display text-4xl font-extrabold">{t(locale, "cartTitle")}</h1>
      <CartView initial={cart} />
    </div>
  );
}
