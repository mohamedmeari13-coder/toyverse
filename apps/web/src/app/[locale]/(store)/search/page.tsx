import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { Listing } from "@/components/catalog/Listing";
import { SearchBox } from "@/components/store/HeaderClient";
import { href } from "@/lib/format";
import { apiQuery, readFilters, type SearchParams } from "@/lib/listing";
import { t } from "@/lib/messages";
import { apiGet } from "@/lib/server-api";
import type { Listing as ListingData } from "@/lib/types";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const q = readFilters(await searchParams).q;
  return { title: q ? `${t(locale, "searchGo")}: ${q}` : t(locale, "searchGo"), robots: { index: false, follow: true } };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const filters = readFilters(await searchParams);
  const data = await apiGet<ListingData>("/api/v1/products", { locale, query: apiQuery(filters), session: false, revalidate: 10 });
  return (
    <div className="container-page pb-10 pt-8">
      <h1 className="font-display text-4xl font-extrabold">{filters.q ? `“${filters.q}”` : t(locale, "searchGo")}</h1>
      <SearchBox className="my-6 max-w-2xl md:hidden" />
      <div className="mt-6">
        <Listing
          locale={locale}
          base={href(locale, "/search")}
          data={data}
          filters={filters}
          hideQ
          emptyHint={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href={href(locale, "/gift-finder")} className="btn btn-pop">
                {t(locale, "heroGift")}
              </Link>
              <Link href={href(locale, "/products")} className="btn btn-ghost">
                {t(locale, "allToys")}
              </Link>
            </div>
          }
        />
      </div>
    </div>
  );
}
