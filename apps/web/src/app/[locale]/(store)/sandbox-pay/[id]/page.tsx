import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { SandboxPay } from "@/components/flow/SandboxPay";
import { t } from "@/lib/messages";
import { apiFind } from "@/lib/server-api";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? t(locale, "sandboxTitle") : "Test payment", robots: { index: false, follow: false } };
}

/** Development only: the test payment page of the sandbox provider (404 when it is off). */
export default async function SandboxPayPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !/^[a-z0-9]{10,40}$/i.test(id)) notFound();
  const p = await apiFind<{ amountMinor: number; status: string; orderNumber: string | null }>(`/api/v1/payments/sandbox/${id}`, { locale, session: true });
  if (!p) notFound();
  return (
    <div className="container-page py-12">
      <div className="card mx-auto max-w-md space-y-4 border-2 border-dashed border-pop p-8 text-center">
        <p className="badge mx-auto bg-pop text-[#2b2140]">TEST</p>
        <h1 className="font-display text-2xl font-extrabold">{t(locale, "sandboxTitle")}</h1>
        <p className="text-muted">{t(locale, "sandboxText")}</p>
        <SandboxPay id={id} amountMinor={p.amountMinor} status={p.status} orderNumber={p.orderNumber} />
      </div>
    </div>
  );
}
