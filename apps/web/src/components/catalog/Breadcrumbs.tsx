import Link from "next/link";
import type { Locale } from "@toyverse/shared";
import { href } from "@/lib/format";
import { t } from "@/lib/messages";
import { ChevronIcon } from "../store/Icons";

/** Where this page sits, as links and as structured data for search engines. */
export function Breadcrumbs({ locale, trail }: { locale: Locale; trail: { name: string; path?: string }[] }) {
  const site = process.env.PUBLIC_WEB_URL ?? "http://localhost:3090";
  const all = [{ name: t(locale, "breadcrumbHome"), path: "/" }, ...trail];
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.path ? `${site}${href(locale, c.path)}` : undefined })),
  };
  return (
    <nav aria-label={t(locale, "breadcrumbHome")} className="mb-4 text-sm">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <ol className="flex flex-wrap items-center gap-1 text-muted">
        {all.map((c, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronIcon className="size-3.5" />}
            {c.path && i < all.length - 1 ? (
              <Link href={href(locale, c.path)} className="hover:text-ink hover:underline">
                {c.name}
              </Link>
            ) : (
              <span aria-current={i === all.length - 1 ? "page" : undefined} className={i === all.length - 1 ? "font-semibold text-ink" : ""}>
                {c.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
