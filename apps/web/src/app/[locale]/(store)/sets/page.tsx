import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { AddSet } from "@/components/flow/AddSet";
import { href, money, posterUrl } from "@/lib/format";
import { t } from "@/lib/messages";
import { apiGet } from "@/lib/server-api";
import type { Bundle } from "@/lib/types";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: t(locale, "setsTitle"), description: t(locale, "setsSubtitle") } : {};
}

export default async function SetsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const bundles = await apiGet<Bundle[]>("/api/v1/bundles", { locale, revalidate: 30 });
  return (
    <div className="container-page py-8">
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{t(locale, "setsTitle")}</h1>
      <p className="mb-8 mt-2 max-w-2xl text-lg text-muted">{t(locale, "setsSubtitle")}</p>
      <ul className="space-y-6">
        {bundles.map((b) => (
          <li key={b.id} id={b.slug} className="card grid scroll-mt-32 gap-6 p-6 md:grid-cols-[1fr_1.2fr]">
            <div className="flex items-end justify-center -space-x-8 rounded-toy bg-surface-2 p-6 rtl:space-x-reverse">
              {b.items.slice(0, 4).map((it, i) => {
                const img = posterUrl(it.toy);
                return img ? <img key={i} src={img} alt="" width={200} height={200} loading="lazy" className="size-36 object-contain drop-shadow-lg" style={{ transform: `rotate(${(i - 1.5) * 6}deg)` }} /> : null;
              })}
            </div>
            <div className="flex flex-col">
              <h2 className="font-display text-2xl font-extrabold">{b.name}</h2>
              {b.description && <p className="mt-2 text-ink/80">{b.description}</p>}
              <h3 className="mt-4 font-bold">{t(locale, "setIncludes")}</h3>
              <ul className="mt-1 space-y-1">
                {b.items.map((it) => (
                  <li key={it.slug}>
                    <Link href={href(locale, `/p/${it.slug}`)} className="hover:underline">
                      {it.quantity > 1 ? `${it.quantity} × ` : ""}
                      {it.name}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-5">
                <div>
                  <p className="num font-display text-3xl font-extrabold">{money(b.priceMinor, locale)}</p>
                  {b.savingMinor > 0 && (
                    <p className="text-sm text-muted">
                      {t(locale, "setWorth", { price: money(b.worthMinor, locale) })} · <span className="font-bold text-accent">{t(locale, "save", { price: money(b.savingMinor, locale) })}</span>
                    </p>
                  )}
                </div>
                <AddSet bundleId={b.id} name={b.name} inStock={b.inStock} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
