import Link from "next/link";
import type { Locale } from "@toyverse/shared";
import { href, money, posterUrl } from "@/lib/format";
import { t } from "@/lib/messages";
import type { ProductCard as Card } from "@/lib/types";
import { CubeIcon } from "../store/Icons";
import { CardActions, SaveButton } from "./CardActions";

/**
 * A toy on a shelf: its picture (a photo or the toy's rendered poster), name, age, price and
 * buttons. Plain HTML and links, so it works with no script and no 3D at all.
 */
export function ProductCard({ product: p, locale, priority }: { product: Card; locale: Locale; priority?: boolean }) {
  const img = p.image?.url ?? posterUrl(p.toy);
  const alt = p.image?.alt || p.name;
  const sale = p.compareAtMinor && p.compareAtMinor > p.priceMinor ? Math.round((1 - p.priceMinor / p.compareAtMinor) * 100) : 0;
  const url = href(locale, `/p/${p.slug}`);
  return (
    <article className="group card relative flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-[0_0_0_1px_var(--c-line),0_22px_36px_-20px_color-mix(in_srgb,var(--c-ink)_45%,transparent)]">
      <div className="relative aspect-square overflow-hidden bg-[radial-gradient(circle_at_50%_38%,var(--c-surface)_0%,var(--c-surface2)_72%)]">
        {img ? (
          <img src={img} alt={alt} width={480} height={480} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" className="size-full object-contain p-4 transition duration-500 group-hover:scale-[1.06] group-hover:-rotate-2" />
        ) : (
          <div className="grid size-full place-items-center text-muted">{p.name}</div>
        )}
        <div className="absolute start-3 top-3 flex flex-wrap gap-1.5">
          {sale > 0 && <span className="badge bg-accent text-accent-ink">−{sale}%</span>}
          {p.badges.includes("new") && <span className="badge bg-primary text-primary-ink">{t(locale, "badgeNew")}</span>}
          {p.badges.includes("best") && <span className="badge bg-pop text-[#2b2140]">{t(locale, "badgeBest")}</span>}
          {p.inStock && p.fewLeft !== null && <span className="badge bg-ink text-bg">{t(locale, "fewLeft", { n: p.fewLeft })}</span>}
        </div>
        {p.hasModel && (
          <span className="absolute bottom-3 start-3 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2 py-1 text-xs font-bold text-ink shadow-sm" title={t(locale, "model3d")}>
            <CubeIcon className="size-3.5" /> 3D
          </span>
        )}
        <SaveButton productId={p.id} name={p.name} />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="text-xs font-semibold text-muted">
          {p.age.label}
          {p.category ? ` · ${p.category.name}` : ""}
        </p>
        <h3 className="font-display text-lg font-bold leading-snug">
          <Link href={url} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {p.name}
          </Link>
        </h3>
        {p.swatches.length > 1 && (
          <ul className="flex gap-1.5" aria-label={t(locale, "colour")}>
            {p.swatches.slice(0, 6).map((s) => (
              <li key={s.id} className="size-4 rounded-full ring-2 ring-surface shadow-[0_0_0_1px_var(--c-line)]" style={{ background: s.color ?? "var(--c-line)" }} title={s.name}>
                <span className="sr-only">{s.name}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto space-y-3 pt-2">
          <p className="leading-tight">
            <span className="num font-display text-xl font-extrabold">{p.priceFrom ? t(locale, "from", { price: money(p.priceMinor, locale) }) : money(p.priceMinor, locale)}</span>
            {sale > 0 && (
              <>
                <span className="num ms-2 text-sm text-muted line-through" aria-hidden="true">
                  {money(p.compareAtMinor!, locale)}
                </span>
                <span className="sr-only">{t(locale, "was", { price: money(p.compareAtMinor!, locale) })}</span>
              </>
            )}
          </p>
          <CardActions product={{ id: p.id, slug: p.slug, name: p.name, inStock: p.inStock, single: p.singleVariant, variantId: p.defaultVariantId }} />
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, locale, eager = 0 }: { products: Card[]; locale: Locale; eager?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id} className="contents">
          <ProductCard product={p} locale={locale} priority={i < eager} />
        </li>
      ))}
    </ul>
  );
}
