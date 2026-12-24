import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { Complete } from "@/components/flow/Complete";
import { t } from "@/lib/messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: t(locale, "thanksTitle"), robots: { index: false } } : {};
}

export default async function CompletePage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <div className="container-page py-8">
      <Suspense fallback={<p className="text-muted">{t(locale, "loading")}</p>}>
        <Complete />
      </Suspense>
    </div>
  );
}
