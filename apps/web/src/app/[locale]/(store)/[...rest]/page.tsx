import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { t } from "@/lib/messages";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? t(locale, "notFoundTitle") : undefined, robots: { index: false } };
}

/** Any other address under a language: the shop's own "not found" page, with its header and footer. */
export default function Unknown() {
  notFound();
}
