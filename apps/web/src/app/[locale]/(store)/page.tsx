import { isLocale, pickText } from "@toyverse/shared";
import { notFound } from "next/navigation";
import { Hero } from "@/components/home/Hero";
import { BundleRail, CategoryTiles, GiftTeaser, PlayTeaser, ProductRail, Story, Trust } from "@/components/home/Sections";
import { href } from "@/lib/format";
import { t } from "@/lib/messages";
import { getHome, getSettings } from "@/lib/server-api";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [home, settings] = await Promise.all([getHome(locale), getSettings(locale)]);
  const name = pickText(settings.store.name, locale) || "TOYVERSE";
  const site = process.env.PUBLIC_WEB_URL ?? "http://localhost:3090";
  const ld = {
    "@context": "https://schema.org",
    "@type": "ToyStore",
    name,
    url: `${site}/${locale}`,
    telephone: settings.store.phone || undefined,
    email: settings.store.email || undefined,
    address: settings.store.address?.street ? { "@type": "PostalAddress", streetAddress: `${settings.store.address.street} ${settings.store.address.building ?? ""}`.trim(), addressLocality: pickText(settings.store.city, locale), addressCountry: "IL" } : undefined,
    geo: settings.store.latitude ? { "@type": "GeoCoordinates", latitude: settings.store.latitude, longitude: settings.store.longitude } : undefined,
    openingHours: pickText(settings.store.hours, locale) || undefined,
    currenciesAccepted: "ILS",
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      {home.sections.map((s, i) => {
        switch (s.type) {
          case "hero":
            return <Hero key={i} title={s.title} subtitle={s.subtitle} />;
          case "categories":
            return <CategoryTiles key={i} categories={s.categories} locale={locale} title={s.title} subtitle={s.subtitle} />;
          case "featured":
            return <ProductRail key={i} products={s.products} locale={locale} title={s.title || t(locale, "featuredTitle")} subtitle={s.subtitle} more={href(locale, "/products")} />;
          case "newArrivals":
            return <ProductRail key={i} products={s.products} locale={locale} title={s.title || t(locale, "newTitle")} subtitle={s.subtitle} more={`${href(locale, "/products")}?sort=newest`} />;
          case "bestSellers":
            return <ProductRail key={i} products={s.products} locale={locale} title={s.title || t(locale, "bestTitle")} subtitle={s.subtitle} more={`${href(locale, "/products")}?sort=best`} />;
          case "giftFinder":
            return <GiftTeaser key={i} locale={locale} title={s.title} subtitle={s.subtitle} />;
          case "playground":
            return settings.experiences.playground ? <PlayTeaser key={i} locale={locale} /> : null;
          case "bundles":
            return <BundleRail key={i} bundles={s.bundles} locale={locale} title={s.title} subtitle={s.subtitle} />;
          case "story":
            return <Story key={i} locale={locale} title={s.title} subtitle={s.subtitle} />;
          case "trust":
            return <Trust key={i} locale={locale} returnDays={settings.checkout.returnDays} />;
          default:
            return null;
        }
      })}
    </>
  );
}
