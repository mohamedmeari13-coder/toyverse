import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { AccountPanel } from "@/components/account/AccountPanel";
import { href } from "@/lib/format";
import { t } from "@/lib/messages";
import { apiGet } from "@/lib/server-api";
import type { Account, MyOrder } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? t(locale, "account") : undefined, robots: { index: false } };
}

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { customer } = await apiGet<{ customer: Account | null }>("/api/v1/account", { locale, session: true });
  if (!customer) redirect(`${href(locale, "/account/login")}?next=${encodeURIComponent(href(locale, "/account"))}`);
  const orders = await apiGet<MyOrder[]>("/api/v1/account/orders", { locale, session: true });
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 font-display text-4xl font-extrabold">{t(locale, "welcome", { name: customer.name.split(" ")[0] ?? customer.name })}</h1>
      <AccountPanel account={customer} orders={orders} />
    </div>
  );
}
