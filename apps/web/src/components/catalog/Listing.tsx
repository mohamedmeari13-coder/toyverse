import Form from "next/form";
import Link from "next/link";
import { AGE_BANDS, INTERESTS, pickText, type Locale } from "@toyverse/shared";
import { activeCount, listingHref, type Filters } from "@/lib/listing";
import { t } from "@/lib/messages";
import type { Listing as ListingData } from "@/lib/types";
import { AutoSubmit } from "./AutoSubmit";
import { ProductGrid } from "./ProductCard";

const SORT_KEYS = [
  ["featured", "sortFeatured"],
  ["relevance", "sortRelevance"],
  ["newest", "sortNewest"],
  ["price_asc", "sortPriceAsc"],
  ["price_desc", "sortPriceDesc"],
  ["bestselling", "sortBest"],
  ["rating", "sortRating"],
] as const;

/**
 * A shelf of toys with filters, sorting and pages. Filters are an ordinary form sent with GET,
 * so they work without scripts; with scripts, changes apply as soon as they are made.
 */
export function Listing({ locale, base, data, filters: f, hideQ, emptyHint }: { locale: Locale; base: string; data: ListingData; filters: Filters; hideQ?: boolean; emptyHint?: React.ReactNode }) {
  const active = activeCount(f);
  const sorts = SORT_KEYS.filter(([k]) => k !== "relevance" || f.q);
  const box = "space-y-2 border-b border-line pb-5";
  const legend = "mb-2 font-display text-base font-bold";
  const hidden = (
    <>
      {hideQ && f.q && <input type="hidden" name="q" value={f.q} />}
      {f.sort && <input type="hidden" name="sort" value={f.sort} />}
    </>
  );
  const form = (
    <Form action={base} className="space-y-5">
      <AutoSubmit />
      {!hideQ && f.q && <input type="hidden" name="q" value={f.q} />}
      {hidden}
      <fieldset className={box}>
        <legend className={legend}>{t(locale, "filterAge")}</legend>
        <div className="flex flex-wrap gap-2">
          <label className="chip">
            <input type="radio" name="age" value="" defaultChecked={!f.age} className="sr-only" />
            {t(locale, "gfAny")}
          </label>
          {AGE_BANDS.map((b) => (
            <label key={b.key} className="chip">
              <input type="radio" name="age" value={b.key} defaultChecked={f.age === b.key} className="sr-only" />
              {pickText(b.label, locale)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className={box}>
        <legend className={legend}>{t(locale, "filterPrice")}</legend>
        <div className="flex items-center gap-2">
          <label className="field flex-1">
            <span className="!text-xs !font-medium text-muted">{t(locale, "priceMin")}</span>
            <input name="min" inputMode="numeric" pattern="[0-9]*" defaultValue={f.min} placeholder={data.facets.price ? String(Math.floor(data.facets.price.min / 100)) : undefined} className="input !min-h-11" />
          </label>
          <span className="mt-5 text-muted">–</span>
          <label className="field flex-1">
            <span className="!text-xs !font-medium text-muted">{t(locale, "priceMax")}</span>
            <input name="max" inputMode="numeric" pattern="[0-9]*" defaultValue={f.max} placeholder={data.facets.price ? String(Math.ceil(data.facets.price.max / 100)) : undefined} className="input !min-h-11" />
          </label>
        </div>
      </fieldset>
      {data.facets.interests.length > 0 && (
        <fieldset className={box}>
          <legend className={legend}>{t(locale, "filterInterests")}</legend>
          <div className="flex flex-wrap gap-2">
            {data.facets.interests.map((i) => (
              <label key={i.key} className="chip">
                <input type="checkbox" name="interests" value={i.key} defaultChecked={f.interests.includes(i.key)} className="sr-only" />
                {pickText(INTERESTS[i.key as keyof typeof INTERESTS], locale) || i.key}
                <span className="num text-xs opacity-70">{i.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {data.facets.brands.length > 1 && (
        <fieldset className={box}>
          <legend className={legend}>{t(locale, "filterBrand")}</legend>
          {data.facets.brands.map((b) => (
            <label key={b.slug} className="flex min-h-10 items-center gap-2.5">
              <input type="checkbox" name="brand" value={b.slug} defaultChecked={f.brand.includes(b.slug)} className="size-5" />
              <span className="flex-1">{b.name}</span>
              <span className="num text-sm text-muted">{b.count}</span>
            </label>
          ))}
        </fieldset>
      )}
      <fieldset className="space-y-1">
        {(
          [
            ["inStock", "filterInStock", f.inStock],
            ["onSale", "filterOnSale", f.onSale],
            ["has3d", "filter3d", f.has3d],
          ] as const
        ).map(([name, key, on]) => (
          <label key={name} className="flex min-h-11 items-center gap-2.5 font-semibold">
            <input type="checkbox" name={name} value="1" defaultChecked={on} className="size-5" />
            {t(locale, key)}
          </label>
        ))}
      </fieldset>
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1" data-no-js-only>
          {t(locale, "apply")}
        </button>
        {active > 0 && (
          <Link href={listingHref(base, { ...f, age: "", min: "", max: "", interests: [], brand: [], inStock: false, onSale: false, has3d: false })} className="btn btn-ghost">
            {t(locale, "clearFilters")}
          </Link>
        )}
      </div>
    </Form>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[17rem_1fr]">
      <aside aria-label={t(locale, "filters")} className="lg:sticky lg:top-32 lg:self-start">
        <details className="group card p-4 lg:hidden" open={false}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-display text-lg font-bold">
            <span>
              {t(locale, "filters")} {active > 0 && <span className="badge num ms-1 bg-primary text-primary-ink">{active}</span>}
            </span>
            <span aria-hidden="true" className="transition group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="pt-4">{form}</div>
        </details>
        <div className="hidden lg:block">{form}</div>
      </aside>
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="font-semibold text-muted" aria-live="polite">
            {t(locale, "results", { n: data.total })}
            {data.relaxed && <span className="ms-2 text-sm">· {t(locale, "relaxed")}</span>}
          </p>
          <Form action={base} className="flex items-center gap-2">
            <AutoSubmit />
            {f.q && <input type="hidden" name="q" value={f.q} />}
            {f.age && <input type="hidden" name="age" value={f.age} />}
            {f.min && <input type="hidden" name="min" value={f.min} />}
            {f.max && <input type="hidden" name="max" value={f.max} />}
            {f.interests.map((i) => (
              <input key={i} type="hidden" name="interests" value={i} />
            ))}
            {f.brand.map((b) => (
              <input key={b} type="hidden" name="brand" value={b} />
            ))}
            {f.inStock && <input type="hidden" name="inStock" value="1" />}
            {f.onSale && <input type="hidden" name="onSale" value="1" />}
            {f.has3d && <input type="hidden" name="has3d" value="1" />}
            <label htmlFor="sort" className="text-sm font-semibold">
              {t(locale, "sortBy")}
            </label>
            <select id="sort" name="sort" defaultValue={data.sort} className="rounded-full bg-surface px-3 py-2 font-semibold ring-1 ring-line">
              {sorts.map(([k, key]) => (
                <option key={k} value={k}>
                  {t(locale, key)}
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-ghost btn-sm" data-no-js-only>
              {t(locale, "apply")}
            </button>
          </Form>
        </div>
        {data.understood.length > 0 && (
          <p className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-muted">{t(locale, "understood")}</span>
            {data.understood.map((u, i) => (
              <span key={i} className="badge bg-pop/40 text-ink">
                {u.label}
              </span>
            ))}
          </p>
        )}
        {data.products.length === 0 ? (
          <div className="card dots grid place-items-center gap-3 px-6 py-16 text-center">
            <img src="/library/teddy-bear--honey.webp" alt="" width={160} height={160} className="size-36 object-contain" />
            <p className="font-display text-2xl font-bold">{t(locale, "noResults")}</p>
            <p className="max-w-md text-muted">{t(locale, "noResultsHint")}</p>
            {emptyHint}
          </div>
        ) : (
          <ProductGrid products={data.products} locale={locale} eager={2} />
        )}
        {data.pages > 1 && (
          <nav className="mt-10 flex items-center justify-center gap-2" aria-label={t(locale, "pageOf", { n: f.page, total: data.pages })}>
            {f.page > 1 && (
              <Link className="btn btn-ghost btn-sm" href={listingHref(base, f, { page: f.page - 1 })} rel="prev">
                {t(locale, "prev")}
              </Link>
            )}
            <span className="px-3 font-semibold text-muted">{t(locale, "pageOf", { n: f.page, total: data.pages })}</span>
            {f.page < data.pages && (
              <Link className="btn btn-ghost btn-sm" href={listingHref(base, f, { page: f.page + 1 })} rel="next">
                {t(locale, "next")}
              </Link>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}
