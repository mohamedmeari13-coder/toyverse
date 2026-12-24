import Link from "next/link";
import type { Locale } from "@toyverse/shared";
import { href, money, posterUrl } from "@/lib/format";
import { t } from "@/lib/messages";
import type { Bundle, Category, ProductCard } from "@/lib/types";
import { ProductCard as Card } from "../catalog/ProductCard";
import { CashIcon, ChevronIcon, GiftIcon, ReturnIcon, StoreIcon, TruckIcon } from "../store/Icons";

export function SectionHead({ title, subtitle, more, locale }: { title: string; subtitle?: string; more?: string; locale: Locale }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{title}</h2>
        {subtitle && <p className="mt-2 max-w-2xl text-lg text-muted">{subtitle}</p>}
      </div>
      {more && (
        <Link href={more} className="inline-flex shrink-0 items-center gap-1 font-bold text-primary hover:underline">
          {t(locale, "seeAll")} <ChevronIcon />
        </Link>
      )}
    </div>
  );
}

/** Category tiles: each shows its toy and the colour of its world. */
export function CategoryTiles({ categories, locale, title, subtitle }: { categories: Category[]; locale: Locale; title: string; subtitle: string }) {
  const tints = ["#ffd9d2", "#d8ecff", "#ffeeb8", "#dff5d6", "#eadcff", "#ffe0f0", "#ffe2c4", "#d6f4ef"];
  return (
    <section className="container-page py-14" aria-labelledby="cat-title">
      <div id="cat-title">
        <SectionHead title={title || t(locale, "categoriesTitle")} subtitle={subtitle || t(locale, "categoriesSubtitle")} locale={locale} />
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
        {categories.map((c, i) => {
          const img = c.image?.url ?? posterUrl(c.icon);
          return (
            <li key={c.slug}>
              <Link href={href(locale, `/c/${c.slug}`)} className="group relative flex h-full flex-col overflow-hidden rounded-toy p-4 transition hover:-translate-y-1" style={{ background: c.color ?? tints[i % tints.length] }}>
                {img && <img src={img} alt="" width={240} height={240} loading="lazy" className="mx-auto aspect-square w-3/4 object-contain drop-shadow-[0_12px_12px_rgba(40,30,80,0.25)] transition duration-500 group-hover:-rotate-6 group-hover:scale-110" />}
                <span className="mt-2 font-display text-lg font-extrabold leading-tight text-[#2b2140] sm:text-xl">{c.name}</span>
                {typeof c.count === "number" && <span className="text-sm font-semibold text-[#2b2140]/85">{t(locale, "toysCount", { n: c.count })}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ProductRail({ products, locale, title, subtitle, more }: { products: ProductCard[]; locale: Locale; title: string; subtitle?: string; more?: string }) {
  if (products.length === 0) return null;
  return (
    <section className="container-page py-12">
      <SectionHead title={title} subtitle={subtitle} more={more} locale={locale} />
      <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {products.slice(0, 8).map((p) => (
          <li key={p.id} className="w-[68%] shrink-0 snap-start sm:w-auto">
            <Card product={p} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GiftTeaser({ locale, title, subtitle }: { locale: Locale; title: string; subtitle: string }) {
  return (
    <section className="container-page py-12">
      <div className="dots relative grid items-center gap-6 overflow-hidden rounded-[calc(var(--r)*1.6)] bg-primary p-8 text-primary-ink sm:grid-cols-[1.3fr_1fr] sm:p-12">
        <div>
          <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{title || t(locale, "giftTeaserTitle")}</h2>
          <p className="mt-3 max-w-lg text-lg opacity-90">{subtitle || t(locale, "giftTeaserText")}</p>
          <Link href={href(locale, "/gift-finder")} className="btn btn-pop mt-6 text-lg">
            <GiftIcon /> {t(locale, "heroGift")}
          </Link>
        </div>
        <div className="relative mx-auto h-48 w-full max-w-xs sm:h-56">
          <img src="/library/gift-box--red.webp" alt="" width={300} height={300} loading="lazy" className="float-toy absolute start-[8%] top-[18%] w-[52%] drop-shadow-xl" style={{ ["--tilt" as string]: "-6deg" }} />
          <img src="/library/gift-box--purple.webp" alt="" width={300} height={300} loading="lazy" className="float-toy absolute end-[6%] top-[4%] w-[40%] drop-shadow-xl" style={{ ["--tilt" as string]: "5deg", ["--period" as string]: "7s" }} />
          <img src="/library/star--gold.webp" alt="" width={200} height={200} loading="lazy" className="float-toy absolute bottom-0 end-[28%] w-[26%] drop-shadow-xl" style={{ ["--period" as string]: "5s" }} />
        </div>
      </div>
    </section>
  );
}

export function PlayTeaser({ locale }: { locale: Locale }) {
  return (
    <section className="container-page py-12">
      <div className="grid items-center gap-6 overflow-hidden rounded-[calc(var(--r)*1.6)] bg-pop p-8 text-[#2b2140] sm:grid-cols-[1fr_1.3fr] sm:p-12">
        <div className="relative mx-auto h-48 w-full max-w-xs sm:order-none">
          <img src="/library/kick-ball--stars.webp" alt="" width={240} height={240} loading="lazy" className="float-toy absolute start-[6%] top-[30%] w-[36%]" style={{ ["--period" as string]: "3s" }} />
          <img src="/library/building-brick--red.webp" alt="" width={240} height={240} loading="lazy" className="float-toy absolute end-[10%] top-[8%] w-[30%]" style={{ ["--tilt" as string]: "12deg" }} />
          <img src="/library/rubber-duck--yellow.webp" alt="" width={240} height={240} loading="lazy" className="float-toy absolute bottom-0 end-[34%] w-[30%]" style={{ ["--period" as string]: "4.5s" }} />
        </div>
        <div>
          <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t(locale, "playTeaserTitle")}</h2>
          <p className="mt-3 max-w-lg text-lg">{t(locale, "playTeaserText")}</p>
          <Link href={href(locale, "/playground")} className="btn btn-primary mt-6 text-lg">
            {t(locale, "playTeaserCta")}
          </Link>
        </div>
      </div>
    </section>
  );
}

export function BundleRail({ bundles, locale, title, subtitle }: { bundles: Bundle[]; locale: Locale; title: string; subtitle: string }) {
  if (bundles.length === 0) return null;
  return (
    <section className="container-page py-12">
      <SectionHead title={title || t(locale, "setsTitle")} subtitle={subtitle || t(locale, "setsSubtitle")} more={href(locale, "/sets")} locale={locale} />
      <ul className="grid gap-5 md:grid-cols-3">
        {bundles.slice(0, 3).map((b) => (
          <li key={b.id} className="card flex flex-col p-5">
            <div className="flex h-36 items-end justify-center -space-x-6 rtl:space-x-reverse">
              {b.items.slice(0, 3).map((it, i) => {
                const img = posterUrl(it.toy);
                return img ? <img key={i} src={img} alt="" width={160} height={160} loading="lazy" className="size-32 object-contain drop-shadow-lg" style={{ transform: `rotate(${(i - 1) * 7}deg)` }} /> : null;
              })}
            </div>
            <h3 className="mt-4 font-display text-xl font-extrabold">{b.name}</h3>
            <p className="mt-1 text-sm text-muted">{b.items.map((i) => (i.quantity > 1 ? `${i.quantity}× ${i.name}` : i.name)).join(" · ")}</p>
            <div className="mt-auto flex items-end justify-between pt-4">
              <p>
                <span className="num font-display text-2xl font-extrabold">{money(b.priceMinor, locale)}</span>
                {b.savingMinor > 0 && <span className="num ms-2 text-sm text-muted line-through">{money(b.worthMinor, locale)}</span>}
              </p>
              {b.savingMinor > 0 && <span className="badge bg-accent text-accent-ink">{t(locale, "save", { price: money(b.savingMinor, locale) })}</span>}
            </div>
            <Link href={`${href(locale, "/sets")}#${b.slug}`} className="btn btn-ghost btn-sm mt-4">
              {t(locale, "setIncludes")}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Story({ locale, title, subtitle }: { locale: Locale; title: string; subtitle: string }) {
  return (
    <section className="container-page py-14">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{title || t(locale, "storyTitle")}</h2>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">{subtitle || t(locale, "storyText")}</p>
      </div>
    </section>
  );
}

export function Trust({ locale, returnDays }: { locale: Locale; returnDays: number }) {
  const items = [
    { icon: TruckIcon, title: t(locale, "trustDelivery"), text: t(locale, "trustDeliveryText") },
    { icon: StoreIcon, title: t(locale, "trustPickup"), text: t(locale, "trustPickupText") },
    { icon: CashIcon, title: t(locale, "trustCash"), text: t(locale, "trustCashText") },
    { icon: ReturnIcon, title: t(locale, "trustReturns", { days: returnDays }), text: t(locale, "trustReturnsText") },
  ];
  return (
    <section className="container-page py-10" aria-label={t(locale, "footerHelp")}>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4 rounded-toy bg-surface-2 p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-primary shadow-sm">
              <Icon className="size-6" />
            </span>
            <span>
              <span className="block font-display text-lg font-bold">{title}</span>
              <span className="block text-sm text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
