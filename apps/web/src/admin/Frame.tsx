"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LOCALES, LOCALE_NAMES, pickText, type Locale, type LocalizedText } from "@toyverse/shared";
import { adminApi } from "./api";
import { useAdmin } from "./context";
import { NAV } from "./nav";
import { Loading } from "./ui";

const isCurrent = (path: string, href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));

/** The signed-in admin: side menu by role, top bar, and the screen. */
export function Frame({ children }: { children: ReactNode }) {
  const { t, staff, known, canAny, locale, setLocale } = useAdmin();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [storeName, setStoreName] = useState("TOYVERSE");

  useEffect(() => {
    if (known && !staff) router.replace(`/admin/login?next=${encodeURIComponent(path)}`);
  }, [known, staff, path, router]);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    void adminApi<{ store: { name: LocalizedText } }>("/settings/public")
      .then((s) => setStoreName(pickText(s.store.name, locale) || "TOYVERSE"))
      .catch(() => {});
  }, [locale]);

  if (!known || !staff) {
    return (
      <div className="grid min-h-svh place-items-center">
        <Loading />
      </div>
    );
  }

  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => canAny(...i.any)) })).filter((g) => g.items.length);
  const nav = (
    <nav aria-label={t("mainNav")} className="space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="mb-1.5 px-3 text-xs font-bold uppercase tracking-wide text-muted">{t(g.label)}</p>
          <ul className="space-y-0.5">
            {g.items.map((i) => {
              const current = isCurrent(path, i.href);
              return (
                <li key={i.href}>
                  <Link href={i.href} aria-current={current ? "page" : undefined} className={`flex min-h-10 items-center gap-3 rounded-xl px-3 text-[0.95rem] font-semibold ${current ? "bg-primary text-primary-ink" : "hover:bg-surface-2"}`}>
                    <span aria-hidden className="w-5 text-center">
                      {i.icon}
                    </span>
                    {t(i.label)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[16.5rem_1fr]">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[90] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-bg">
        {t("skip")}
      </a>
      <aside className="sticky top-0 hidden h-svh overflow-y-auto border-e border-line bg-surface px-3 py-5 lg:block">
        <Link href="/admin" className="mb-6 block px-3">
          <span className="block font-display text-lg font-bold leading-tight">{storeName}</span>
          <span className="text-xs font-semibold text-muted">{t("adminTitle")}</span>
        </Link>
        {nav}
      </aside>

      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={t("mainNav")}>
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label={t("closeMenu")} onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 start-0 w-[min(20rem,85vw)] overflow-y-auto bg-surface px-3 py-5 shadow-2xl">
            <div className="mb-5 flex items-center justify-between px-3">
              <span className="font-display text-lg font-bold">{storeName}</span>
              <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-3" onClick={() => setOpen(false)} aria-label={t("closeMenu")}>
                ✕
              </button>
            </div>
            {nav}
          </div>
        </div>
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-line bg-bg/95 px-4 backdrop-blur sm:px-6">
          <button type="button" className="btn btn-ghost btn-sm !min-h-10 !px-3 lg:hidden" onClick={() => setOpen(true)} aria-label={t("openMenu")} aria-expanded={open}>
            ☰
          </button>
          <span className="font-display font-bold lg:hidden">{storeName}</span>
          <div className="ms-auto flex items-center gap-2">
            <a href={`/${locale}?preview=1`} target="_blank" rel="noopener" className="btn btn-ghost btn-sm !min-h-10 hidden sm:inline-flex">
              {t("viewShop")} <span aria-hidden>↗</span>
            </a>
            <label className="sr-only" htmlFor="admin-lang">
              {t("language")}
            </label>
            <select id="admin-lang" className="input !min-h-10 !w-auto !py-1 text-sm" value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
              {LOCALES.map((l) => (
                <option key={l} value={l}>
                  {LOCALE_NAMES[l]}
                </option>
              ))}
            </select>
            <UserMenu />
          </div>
        </header>
        <main id="admin-main" className="mx-auto w-full max-w-[90rem] px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}

function UserMenu() {
  const { t, staff, refreshMe } = useAdmin();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (!staff) return null;
  return (
    <div className="relative">
      <button type="button" className="flex min-h-10 items-center gap-2 rounded-full bg-surface px-2 pe-3 font-semibold shadow-[inset_0_0_0_1.5px_var(--c-line)]" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <span className="grid size-7 place-items-center rounded-full bg-primary text-sm text-primary-ink" aria-hidden>
          {staff.name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-[10rem] truncate text-sm sm:inline">{staff.name}</span>
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-12 z-40 w-56 rounded-xl bg-surface p-1.5 shadow-xl ring-1 ring-line" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          <p className="px-3 py-2 text-xs text-muted" dir="ltr">
            {staff.email}
          </p>
          <Link role="menuitem" href="/admin/account" className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface-2" onClick={() => setOpen(false)}>
            {t("navAccount")}
          </Link>
          <button
            role="menuitem"
            type="button"
            className="block w-full rounded-lg px-3 py-2 text-start text-sm font-semibold hover:bg-surface-2"
            onClick={async () => {
              await adminApi("/admin/auth/logout", { method: "POST" }).catch(() => {});
              await refreshMe();
              router.replace("/admin/login");
            }}
          >
            {t("signOut")}
          </button>
        </div>
      )}
    </div>
  );
}
