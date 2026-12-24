"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { pickText, type Locale } from "@toyverse/shared";
import { translator, type T } from "./messages";
import type { PublicSettings } from "./types";

/** What every client component may need and that does not change during a visit: language, words, settings. */
interface Site {
  locale: Locale;
  t: T;
  settings: PublicSettings;
  storeName: string;
}

const Ctx = createContext<Site | null>(null);

export function SiteProvider({ locale, settings, children }: { locale: Locale; settings: PublicSettings; children: ReactNode }) {
  const value = useMemo(() => ({ locale, t: translator(locale), settings, storeName: pickText(settings.store.name, locale) || "TOYVERSE" }), [locale, settings]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSite(): Site {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSite outside SiteProvider");
  return s;
}
