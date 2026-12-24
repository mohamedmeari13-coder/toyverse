import Link from "next/link";
import { pickText, type Locale } from "@toyverse/shared";
import { href, posterUrl } from "@/lib/format";
import { t } from "@/lib/messages";
import type { Category, PublicSettings } from "@/lib/types";
import { CartButton, LanguageSwitch, MobileMenu, SavedLink, SearchBox } from "./HeaderClient";
import { UserIcon } from "./Icons";
import { Logo } from "./Logo";

export function Header({ locale, settings, categories, preview }: { locale: Locale; settings: PublicSettings; categories: Category[]; preview: boolean }) {
  const name = pickText(settings.store.name, locale) || "TOYVERSE";
  const icon = (c: Category) => posterUrl(c.icon);
  const extras = [
    { href: href(locale, "/gift-finder"), label: t(locale, "giftFinder"), icon: posterUrl({ id: "gift-box", variant: "red" }) },
    ...(settings.experiences.playground ? [{ href: href(locale, "/playground"), label: t(locale, "playground"), icon: posterUrl({ id: "kick-ball", variant: "stars" }) }] : []),
    { href: href(locale, "/sets"), label: t(locale, "sets"), icon: posterUrl({ id: "gift-box", variant: "purple" }) },
  ];
  const menu = [{ href: href(locale, "/products"), label: t(locale, "allToys"), icon: null }, ...categories.map((c) => ({ href: href(locale, `/c/${c.slug}`), label: c.name, icon: icon(c) })), ...extras];
  return (
    <>
      <a href="#main" className="sr-only z-[100] rounded-full bg-ink px-4 py-2 font-semibold text-bg focus:not-sr-only focus:fixed focus:top-3 focus:start-3">
        {t(locale, "skip")}
      </a>
      {settings.store.demoBanner && <p className="bg-ink px-4 py-1.5 text-center text-xs font-medium text-bg sm:text-sm">{t(locale, "demoNotice")}</p>}
      {preview && (
        <p className="bg-pop px-4 py-1.5 text-center text-sm font-semibold text-[#2b2140]">
          {t(locale, "previewNotice")}{" "}
          <a href="?preview=0" className="underline">
            {t(locale, "exitPreview")}
          </a>
        </p>
      )}
      <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/90 backdrop-blur-md">
        <div className="container-page flex h-[4.5rem] items-center gap-3">
          <MobileMenu links={menu} />
          <Link href={href(locale, "/")} className="shrink-0 rounded-xl" aria-label={name}>
            <Logo name={name} url={settings.logoUrl} />
          </Link>
          <SearchBox className="mx-auto hidden w-full max-w-xl md:block" />
          <div className="ms-auto flex items-center gap-1 md:ms-0">
            <div className="hidden xl:block">
              <LanguageSwitch compact />
            </div>
            <SavedLink />
            <Link href={href(locale, "/account")} className="grid size-11 place-items-center rounded-full hover:bg-surface-2" aria-label={t(locale, "account")}>
              <UserIcon />
            </Link>
            <CartButton />
          </div>
        </div>
        <nav className="no-scrollbar container-page hidden h-12 items-center gap-1 overflow-x-auto lg:flex" aria-label={t(locale, "categories")}>
          {categories.map((c) => (
            <Link key={c.slug} href={href(locale, `/c/${c.slug}`)} className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.95rem] font-semibold text-ink/85 hover:bg-surface-2 hover:text-ink">
              {icon(c) && <img src={icon(c)!} alt="" className="size-7 object-contain" width={28} height={28} />}
              {c.name}
            </Link>
          ))}
          <span className="mx-1 h-6 w-px shrink-0 bg-line" aria-hidden="true" />
          {extras.map((e) => (
            <Link key={e.href} href={e.href} className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.95rem] font-bold text-primary hover:bg-surface-2">
              {e.label}
            </Link>
          ))}
        </nav>
      </header>
    </>
  );
}
