"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { LOCALE_NAMES, LOCALES, type Locale } from "@toyverse/shared";
import { api } from "@/lib/client-api";
import { href, money, posterUrl } from "@/lib/format";
import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import type { ToyRef } from "@/lib/types";
import { CartIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon } from "./Icons";

export function CartButton() {
  const { t } = useSite();
  const count = useShop((s) => s.cart?.count ?? 0);
  const open = useShop((s) => s.setCartOpen);
  return (
    <button type="button" onClick={() => open(true)} className="relative grid size-11 place-items-center rounded-full bg-primary text-primary-ink shadow-[0_3px_0_color-mix(in_srgb,var(--c-primary)_60%,#000)] transition active:translate-y-0.5" aria-label={t("cartCount", { n: count })}>
      <CartIcon />
      {count > 0 && <span className="num absolute -top-1 -end-1 grid min-w-5 place-items-center rounded-full bg-pop px-1 text-xs font-extrabold text-[#2b2140] ring-2 ring-bg">{count}</span>}
    </button>
  );
}

export function SavedLink() {
  const { t, locale } = useSite();
  const count = useShop((s) => s.saved.size);
  return (
    <Link href={href(locale, "/saved")} className="relative grid size-11 place-items-center rounded-full text-ink hover:bg-surface-2" aria-label={`${t("saved")}${count ? ` (${count})` : ""}`}>
      <HeartIcon filled={count > 0} className={`size-5 ${count > 0 ? "text-accent" : ""}`} />
    </Link>
  );
}

export function LanguageSwitch({ compact }: { compact?: boolean }) {
  const { locale, t } = useSite();
  const path = usePathname();
  const rest = path.split("/").slice(2).join("/");
  return (
    <nav aria-label={t("language")} className="flex items-center gap-1">
      {LOCALES.filter((l) => !compact || l !== locale).map((l: Locale) => (
        <a
          key={l}
          href={`/${l}${rest ? `/${rest}` : ""}`}
          hrefLang={l}
          lang={l}
          aria-current={l === locale ? "true" : undefined}
          className={`rounded-full px-2.5 py-1.5 text-sm font-semibold ${l === locale ? "bg-ink text-bg" : "text-muted hover:bg-surface-2 hover:text-ink"}`}
        >
          {LOCALE_NAMES[l]}
        </a>
      ))}
    </nav>
  );
}

interface Suggest {
  products: { slug: string; name: string; priceMinor: number; image: { url: string } | null; toy: ToyRef | null; category: { name: string } | null }[];
  categories: { slug: string; name: string }[];
  understood: { label: string }[];
  total: number;
}

/** Search with suggestions while typing (a combobox: arrows to move, Enter to open). */
export function SearchBox({ className = "", autoFocus }: { className?: string; autoFocus?: boolean }) {
  const { t, locale } = useSite();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [data, setData] = useState<Suggest | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setData(null);
      return;
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      api<Suggest>(`/search/suggest?q=${encodeURIComponent(term)}`, { locale, signal: ctl.signal })
        .then((d) => {
          setData(d);
          setActive(-1);
          setOpen(true);
        })
        .catch(() => undefined);
    }, 160);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q, locale]);

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const items = [...(data?.categories ?? []).map((c) => ({ key: `c-${c.slug}`, url: href(locale, `/c/${c.slug}`) })), ...(data?.products ?? []).map((p) => ({ key: `p-${p.slug}`, url: href(locale, `/p/${p.slug}`) }))];
  const go = (url: string) => {
    setOpen(false);
    router.push(url);
  };

  return (
    <div ref={box} className={`relative ${className}`}>
      <form
        role="search"
        action={href(locale, "/search")}
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && items[active]) return go(items[active]!.url);
          if (q.trim()) go(`${href(locale, "/search")}?q=${encodeURIComponent(q.trim())}`);
        }}
      >
        <label htmlFor={`${id}-q`} className="sr-only">
          {t("searchLabel")}
        </label>
        <div className="flex items-center rounded-full bg-surface ps-4 pe-1.5 shadow-[inset_0_0_0_1.5px_var(--c-line)] focus-within:shadow-[inset_0_0_0_2px_var(--c-primary)]">
          <SearchIcon className="size-5 shrink-0 text-muted" />
          <input
            id={`${id}-q`}
            name="q"
            type="search"
            value={q}
            autoFocus={autoFocus}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => data && setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setOpen(true);
                setActive((a) => Math.min(items.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(-1, a - 1));
              } else if (e.key === "Escape") setOpen(false);
            }}
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            role="combobox"
            aria-expanded={open && Boolean(data)}
            aria-controls={`${id}-list`}
            aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
            className="h-11 w-full min-w-0 bg-transparent px-3 text-[0.98rem] outline-none placeholder:text-muted"
          />
          <button type="submit" className="btn btn-primary btn-sm !min-h-9 !px-4">
            {t("searchGo")}
          </button>
        </div>
      </form>
      {open && data && (
        <div id={`${id}-list`} role="listbox" className="card pop-in absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 max-h-[70vh] overflow-auto p-2">
          {data.understood.length > 0 && <p className="px-3 py-1.5 text-xs font-semibold text-muted">{t("understood")} {data.understood.map((u) => u.label).join(" · ")}</p>}
          {items.length === 0 && <p className="px-3 py-3 text-sm text-muted">{t("searchNoSuggest")}</p>}
          {data.categories.map((c, i) => (
            <button key={c.slug} id={`${id}-${i}`} role="option" aria-selected={active === i} aria-label={`${t("categories")}: ${c.name}`} type="button" onClick={() => go(href(locale, `/c/${c.slug}`))} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start ${active === i ? "bg-surface-2" : "hover:bg-surface-2"}`}>
              <span className="badge bg-pop/40 text-ink">{t("categories")}</span>
              <span className="font-semibold">{c.name}</span>
            </button>
          ))}
          {data.products.map((p, j) => {
            const i = data.categories.length + j;
            const img = p.image?.url ?? posterUrl(p.toy);
            return (
              <button key={p.slug} id={`${id}-${i}`} role="option" aria-selected={active === i} aria-label={`${p.name}, ${money(p.priceMinor, locale)}`} type="button" onClick={() => go(href(locale, `/p/${p.slug}`))} className={`flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-start ${active === i ? "bg-surface-2" : "hover:bg-surface-2"}`}>
                {img ? <img src={img} alt="" className="size-12 shrink-0 rounded-lg bg-surface-2 object-contain p-1" width={48} height={48} loading="lazy" /> : <span className="size-12 shrink-0 rounded-lg bg-surface-2" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  {p.category && <span className="block truncate text-xs text-muted">{p.category.name}</span>}
                </span>
                <span className="num shrink-0 text-sm font-bold">{money(p.priceMinor, locale)}</span>
              </button>
            );
          })}
          {data.total > data.products.length && (
            <button type="button" onClick={() => go(`${href(locale, "/search")}?q=${encodeURIComponent(q.trim())}`)} className="mt-1 w-full rounded-xl px-3 py-2.5 text-center text-sm font-bold text-primary hover:bg-surface-2">
              {t("searchSeeAll", { n: data.total })}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function MobileMenu({ links }: { links: { href: string; label: string; icon?: string | null }[] }) {
  const { t } = useSite();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-full hover:bg-surface-2 lg:hidden" aria-label={t("menu")} aria-expanded={open}>
        <MenuIcon />
      </button>
      <dialog ref={dialog} onClose={() => setOpen(false)} className="m-0 ms-auto h-dvh max-h-none w-[min(88vw,380px)] max-w-none bg-bg p-0 text-ink shadow-2xl backdrop:bg-ink/40 open:flex open:flex-col">
        <div className="flex items-center justify-between border-b border-line p-4">
          <span className="font-display text-xl font-bold">{t("menu")}</span>
          <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full hover:bg-surface-2" aria-label={t("closeMenu")}>
            <CloseIcon />
          </button>
        </div>
        <div className="p-4">
          <SearchBox />
        </div>
        <nav className="flex-1 overflow-auto px-2 pb-4" aria-label={t("shop")}>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="flex items-center gap-3 rounded-xl px-3 py-3 text-lg font-semibold hover:bg-surface-2">
              {l.icon ? <img src={l.icon} alt="" className="size-9 object-contain" width={36} height={36} loading="lazy" /> : <span className="size-9" />}
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-line p-4">
          <LanguageSwitch />
        </div>
      </dialog>
    </>
  );
}
