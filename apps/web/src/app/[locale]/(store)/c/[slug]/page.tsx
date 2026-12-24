import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { CategoryHero } from "@/components/catalog/CategoryHero";
import { Listing } from "@/components/catalog/Listing";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { href, posterUrl } from "@/lib/format";
import { apiQuery, readFilters, type SearchParams } from "@/lib/listing";
import { t } from "@/lib/messages";
import { apiFind, apiGet } from "@/lib/server-api";
import type { Category, Listing as ListingData } from "@/lib/types";

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const c = await apiFind<Category>(`/api/v1/categories/${encodeURIComponent(slug)}`, { locale, revalidate: 60 });
  if (!c) return {};
  return { title: c.seo?.title || c.name, description: c.seo?.description || c.description, alternates: { canonical: `/${locale}/c/${c.slug}` }, openGraph: { images: c.image?.url ?? posterUrl(c.icon) ?? undefined } };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const category = await apiFind<Category>(`/api/v1/categories/${encodeURIComponent(slug)}`, { locale, revalidate: 60 });
  if (!category) notFound();
  const filters = readFilters(await searchParams);
  const data = await apiGet<ListingData>("/api/v1/products", { locale, query: apiQuery(filters, { category: category.slug }), revalidate: 20 });
  const base = href(locale, `/c/${category.slug}`);
  return (
    <div className="container-page pb-10 pt-6">
      <Breadcrumbs locale={locale} trail={[{ name: category.name }]} />
      <CategoryHero category={category} />
      <header className="mb-8 mt-8 max-w-3xl">
        <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{category.name}</h1>
        {category.description && <p className="mt-3 text-lg text-muted">{category.description}</p>}
        {(category.children?.length ?? 0) > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {category.children!.map((k) => (
              <li key={k.slug}>
                <Link href={href(locale, `/c/${k.slug}`)} className="chip">
                  {k.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </header>
      <Listing locale={locale} base={base} data={data} filters={filters} emptyHint={<Link href={href(locale, "/products")} className="btn btn-primary">{t(locale, "allToys")}</Link>} />
    </div>
  );
}
