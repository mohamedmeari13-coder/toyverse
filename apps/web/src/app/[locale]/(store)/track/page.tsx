import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { TrackForm } from "@/components/flow/TrackForm";
import { t } from "@/lib/messages";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ number?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: t(locale, "trackTitle") } : {};
}

export default async function TrackPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { number } = await searchParams;
  return (
    <div className="container-page py-10">
      <header className="mx-auto mb-8 max-w-lg text-center">
        <img src="/library/rc-truck--volt.webp" alt="" width={140} height={140} className="mx-auto size-28 object-contain" />
        <h1 className="mt-2 font-display text-4xl font-extrabold">{t(locale, "trackTitle")}</h1>
        <p className="mt-2 text-muted">{t(locale, "trackIntro")}</p>
      </header>
      <TrackForm number={number && /^[A-Z]{2}-\d{4,9}$/.test(number) ? number : undefined} />
    </div>
  );
}
