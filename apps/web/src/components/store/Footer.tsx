import Link from "next/link";
import { pickText, type Locale } from "@toyverse/shared";
import { href, whatsappLink } from "@/lib/format";
import { t } from "@/lib/messages";
import type { Category, PublicSettings } from "@/lib/types";
import { LanguageSwitch } from "./HeaderClient";
import { PhoneIcon, WhatsappIcon } from "./Icons";
import { Logo } from "./Logo";
import { QualityMenu } from "./QualityMenu";
import { NewsletterForm } from "./NewsletterForm";

export function Footer({ locale, settings, categories }: { locale: Locale; settings: PublicSettings; categories: Category[] }) {
  const s = settings.store;
  const name = pickText(s.name, locale) || "TOYVERSE";
  const head = "mb-3 font-display text-lg font-bold";
  const link = "block py-1 text-ink/80 hover:text-primary hover:underline";
  return (
    <footer className="mt-20 border-t border-line bg-surface-2/60">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div className="space-y-4">
          <Logo name={name} url={settings.logoUrl} />
          <p className="max-w-xs text-muted">{pickText(s.tagline, locale)}</p>
          <div className="flex flex-wrap gap-2">
            {s.phone && (
              <a href={`tel:${s.phone}`} className="btn btn-ghost btn-sm">
                <PhoneIcon className="size-4" /> {t(locale, "callShop")}
              </a>
            )}
            {s.whatsapp && (
              <a href={whatsappLink(s.whatsapp)} className="btn btn-ghost btn-sm" rel="noopener" target="_blank">
                <WhatsappIcon className="size-4" /> {t(locale, "whatsappShop")}
              </a>
            )}
          </div>
        </div>
        <nav aria-label={t(locale, "footerShop")}>
          <h2 className={head}>{t(locale, "footerShop")}</h2>
          <Link className={link} href={href(locale, "/products")}>
            {t(locale, "allToys")}
          </Link>
          {categories.slice(0, 8).map((c) => (
            <Link key={c.slug} className={link} href={href(locale, `/c/${c.slug}`)}>
              {c.name}
            </Link>
          ))}
          <Link className={link} href={href(locale, "/gift-finder")}>
            {t(locale, "giftFinder")}
          </Link>
        </nav>
        <nav aria-label={t(locale, "footerHelp")}>
          <h2 className={head}>{t(locale, "footerHelp")}</h2>
          <Link className={link} href={href(locale, "/track")}>
            {t(locale, "track")}
          </Link>
          {(
            [
              ["delivery", "pageDelivery"],
              ["returns", "pageReturns"],
              ["terms", "pageTerms"],
              ["privacy", "pagePrivacy"],
              ["accessibility", "pageAccessibility"],
              ["about", "pageAbout"],
            ] as const
          ).map(([slug, key]) => (
            <Link key={slug} className={link} href={href(locale, `/info/${slug}`)}>
              {t(locale, key)}
            </Link>
          ))}
        </nav>
        <div className="space-y-6">
          <div>
            <h2 className={head}>{t(locale, "footerVisit")}</h2>
            <p className="text-ink/80">{[s.address?.street && `${s.address.street} ${s.address.building ?? ""}`.trim(), pickText(s.city, locale)].filter(Boolean).join(", ")}</p>
            <p className="text-muted">{pickText(s.hours, locale)}</p>
          </div>
          <NewsletterForm />
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-4 py-6 text-sm text-muted md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p>
              © {new Date().getFullYear()} {s.legalName || name}. {t(locale, "rights")} {s.companyNumber && t(locale, "footerCompany", { name: s.legalName || name, number: s.companyNumber })}
            </p>
            <p>
              {t(locale, "pricesIncludeVat")} {t(locale, "toysIllustrated")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <QualityMenu />
            <LanguageSwitch />
          </div>
        </div>
      </div>
    </footer>
  );
}
