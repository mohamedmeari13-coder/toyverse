import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { PlaygroundView } from "@/components/flow/PlaygroundView";
import { t } from "@/lib/messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: t(locale, "pgTitle"), description: t(locale, "pgIntro") };
}

export default async function PlaygroundPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <div className="container-page py-8">
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{t(locale, "pgTitle")}</h1>
      <p className="mb-6 mt-2 max-w-2xl text-lg text-muted">{t(locale, "pgIntro")}</p>
      <PlaygroundView />
    </div>
  );
}
