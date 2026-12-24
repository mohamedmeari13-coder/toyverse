import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { isLocale, pickText } from "@toyverse/shared";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { ProductRail } from "@/components/home/Sections";
import { ProductMain } from "@/components/product/ProductMain";
import { RememberViewed } from "@/components/product/RecentlyViewed";
import { ReviewForm } from "@/components/product/ReviewForm";
import { date, href, num, posterUrl } from "@/lib/format";
import { t } from "@/lib/messages";
import { apiFind, getSettings } from "@/lib/server-api";
import type { ProductDetail } from "@/lib/types";

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ v?: string }> };

async function load(locale: "ar" | "he" | "en", slug: string) {
  return apiFind<ProductDetail & { redirectTo?: string }>(`/api/v1/products/${encodeURIComponent(slug)}`, { locale, revalidate: 20 });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const p = await load(locale, slug);
  if (!p || p.redirectTo) return {};
  const image = p.media[0]?.url ?? posterUrl(p.toy);
  return {
    title: p.seo.title || p.name,
    description: p.seo.description || p.short,
    alternates: { canonical: `/${locale}/p/${p.slug}`, languages: { ar: `/ar/p/${p.slug}`, he: `/he/p/${p.slug}`, en: `/en/p/${p.slug}` } },
    openGraph: { title: p.name, description: p.short, images: image ? [{ url: image }] : undefined, type: "website" },
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const [p, settings, sp] = await Promise.all([load(locale, slug), getSettings(locale), searchParams]);
  if (!p) notFound();
  if (p.redirectTo) permanentRedirect(href(locale, `/p/${p.redirectTo}`));

  const site = process.env.PUBLIC_WEB_URL ?? "http://localhost:3090";
  const image = p.media[0]?.url ?? posterUrl(p.toy);
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.short || p.description,
    image: image ? [`${site}${image}`] : undefined,
    sku: p.variants[0]?.sku,
    brand: p.brand ? { "@type": "Brand", name: p.brand.name } : undefined,
    audience: { "@type": "PeopleAudience", suggestedMinAge: Math.floor(p.age.min / 12) },
    aggregateRating: p.reviews.count > 0 && p.reviews.avg ? { "@type": "AggregateRating", ratingValue: p.reviews.avg, reviewCount: p.reviews.count } : undefined,
    offers: p.variants.map((v) => ({
      "@type": "Offer",
      sku: v.sku,
      price: (v.priceMinor / 100).toFixed(2),
      priceCurrency: "ILS",
      availability: v.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${site}/${locale}/p/${p.slug}?v=${v.id}`,
    })),
  };
  const d = p.dimensions;
  const facts: [string, string][] = [];
  if (d && (d.widthCm || d.heightCm || d.depthCm)) facts.push([t(locale, "size"), t(locale, "dimensionsCm", { w: d.widthCm ? num(d.widthCm, locale, 1) : "–", h: d.heightCm ? num(d.heightCm, locale, 1) : "–", d: d.depthCm ? num(d.depthCm, locale, 1) : "–" })]);
  if (p.weightGrams) facts.push([t(locale, "weight"), t(locale, "grams", { n: num(p.weightGrams, locale) })]);
  if (p.pieces) facts.push([t(locale, "pieces"), num(p.pieces, locale)]);
  if (p.materials.length) facts.push([t(locale, "materials"), p.materials.map((m) => m.label).join(", ")]);
  if (p.settingOfUse) facts.push([t(locale, "whereToPlay"), t(locale, p.settingOfUse === "outdoor" ? "outdoor" : p.settingOfUse === "both" ? "both" : "indoor")]);
  const sku = p.variants.find((v) => v.isDefault)?.sku ?? p.variants[0]?.sku;
  const initial = sp.v && p.variants.some((v) => v.id === sp.v) ? sp.v : null;

  return (
    <div className="container-page pb-10 pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <RememberViewed id={p.id} />
      <Breadcrumbs locale={locale} trail={[...p.breadcrumbs.map((b) => ({ name: b.name, path: `/c/${b.slug}` })), { name: p.name }]} />
      <ProductMain product={p} initialVariant={initial} whatsapp={settings.store.whatsapp || null} />

      <div className="mt-14 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="about">
          <h2 id="about" className="font-display text-2xl font-extrabold">
            {t(locale, "aboutToy")}
          </h2>
          <div className="prose-toy mt-3 max-w-none text-lg text-ink/85">{(p.description || p.short).split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}</div>
          {(p.skills.length > 0 || p.interests.length > 0) && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {p.skills.length > 0 && (
                <div>
                  <h3 className="mb-2 font-display text-lg font-bold">{t(locale, "skills")}</h3>
                  <ul className="flex flex-wrap gap-2">
                    {p.skills.map((s) => (
                      <li key={s.key} className="badge bg-primary/12 py-1.5 text-sm text-ink">
                        {s.label}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {p.interests.length > 0 && (
                <div>
                  <h3 className="mb-2 font-display text-lg font-bold">{t(locale, "interests")}</h3>
                  <ul className="flex flex-wrap gap-2">
                    {p.interests.map((s) => (
                      <li key={s.key} className="badge bg-pop/30 py-1.5 text-sm text-ink">
                        {s.label}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
        <aside className="space-y-6">
          <section className="card p-5" aria-labelledby="details">
            <h2 id="details" className="font-display text-xl font-extrabold">
              {t(locale, "details")}
            </h2>
            <dl className="mt-3 divide-y divide-line">
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">{t(locale, "ages")}</dt>
                <dd className="font-semibold">{p.age.label}</dd>
              </div>
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-end font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            {sku && <p className="num mt-2 text-xs text-muted">{t(locale, "sku", { sku })}</p>}
          </section>
          {p.safety.length > 0 && (
            <section className="rounded-toy border-2 border-pop bg-pop/15 p-5" aria-labelledby="safety">
              <h2 id="safety" className="font-display text-xl font-extrabold">
                ⚠ {t(locale, "safetyTitle")}
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 ps-5">
                {p.safety.map((s) => (
                  <li key={s.key}>{s.label}</li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-muted">{t(locale, "safetyNote")}</p>
            </section>
          )}
        </aside>
      </div>

      {p.boughtTogether.length > 0 && <ProductRail products={p.boughtTogether} locale={locale} title={t(locale, "boughtTogether")} />}
      {p.accessories.length > 0 && <ProductRail products={p.accessories} locale={locale} title={t(locale, "accessories")} />}

      <section id="reviews" className="mt-10 scroll-mt-32" aria-labelledby="reviews-title">
        <h2 id="reviews-title" className="font-display text-2xl font-extrabold">
          {t(locale, "reviews")} {p.reviews.count > 0 && <span className="num text-muted">({p.reviews.count})</span>}
        </h2>
        {p.reviews.count === 0 ? (
          <p className="mt-2 text-muted">{t(locale, "noReviews")}</p>
        ) : (
          <div className="mt-4 grid gap-8 md:grid-cols-[16rem_1fr]">
            <div>
              <p className="font-display text-5xl font-extrabold">
                <span className="num">{p.reviews.avg?.toFixed(1)}</span> <span className="text-2xl text-pop">★</span>
              </p>
              <ul className="mt-3 space-y-1">
                {p.reviews.histogram.map((h) => (
                  <li key={h.rating} className="flex items-center gap-2 text-sm">
                    <span className="num w-4">{h.rating}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <span className="block h-full rounded-full bg-pop" style={{ width: `${p.reviews.count ? (h.count / p.reviews.count) * 100 : 0}%` }} />
                    </span>
                    <span className="num w-6 text-end text-muted">{h.count}</span>
                  </li>
                ))}
              </ul>
            </div>
            <ul className="space-y-4">
              {p.reviews.items.map((r) => (
                <li key={r.id} className="card p-5">
                  <p className="text-pop" aria-label={t(locale, "stars", { n: r.rating })}>
                    {"★".repeat(r.rating)}
                    <span className="text-line">{"★".repeat(5 - r.rating)}</span>
                  </p>
                  {r.title && <p className="mt-1 font-bold">{r.title}</p>}
                  <p className="mt-1 text-ink/85">{r.body}</p>
                  <p className="mt-2 text-sm text-muted">
                    {r.name} · {date(r.createdAt, locale, "short")} {r.verified && <span className="badge ms-1 bg-primary/12 text-ink">{t(locale, "verifiedBuyer")}</span>}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-5">
          <ReviewForm slug={p.slug} />
        </div>
      </section>

      {p.related.length > 0 && <ProductRail products={p.related} locale={locale} title={t(locale, "related")} />}
      <p className="sr-only">{pickText(settings.store.name, locale)}</p>
    </div>
  );
}
