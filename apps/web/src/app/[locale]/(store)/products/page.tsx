import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { Listing } from "@/components/catalog/Listing";
import { href } from "@/lib/format";
import { apiQuery, readFilters, type SearchParams } from "@/lib/listing";
import { t } from "@/lib/messages";
import { apiGet } from "@/lib/server-api";
import type { Listing as ListingData } from "@/lib/types";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: t(locale, "allToys"), alternates: { canonical: `/${locale}/products` } };
}

export default async function ProductsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const filters = readFilters(await searchParams);
  const data = await apiGet<ListingData>("/api/v1/products", { locale, query: apiQuery(filters), revalidate: 20 });
  return (
    <div className="container-page pb-10 pt-6">
      <Breadcrumbs locale={locale} trail={[{ name: t(locale, "allToys") }]} />
      <h1 className="mb-8 font-display text-4xl font-extrabold sm:text-5xl">{t(locale, "allToys")}</h1>
      <Listing locale={locale} base={href(locale, "/products")} data={data} filters={filters} />
    </div>
  );
}
