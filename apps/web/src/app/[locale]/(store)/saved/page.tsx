import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { SavedView } from "@/components/flow/SavedView";
import { t } from "@/lib/messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: t(locale, "savedTitle"), robots: { index: false } } : {};
}

export default async function SavedPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 font-display text-4xl font-extrabold">{t(locale, "savedTitle")}</h1>
      <SavedView />
    </div>
  );
}
