import Link from "next/link";
import { headers } from "next/headers";
import { isLocale, type Locale } from "@toyverse/shared";
import { href } from "@/lib/format";
import { t } from "@/lib/messages";

export default async function NotFound() {
  const h = await headers();
  const l = h.get("x-locale");
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <div className="container-page grid place-items-center py-20 text-center">
      <img src="/library/teddy-bear--cocoa.webp" alt="" width={200} height={200} className="float-toy size-44 object-contain" />
      <h1 className="mt-4 font-display text-4xl font-extrabold">{t(locale, "notFoundTitle")}</h1>
      <p className="mt-2 max-w-md text-lg text-muted">{t(locale, "notFoundText")}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href={href(locale, "/")} className="btn btn-primary">
          {t(locale, "backHome")}
        </Link>
        <Link href={href(locale, "/search")} className="btn btn-ghost">
          {t(locale, "searchGo")}
        </Link>
      </div>
    </div>
  );
}
