import "../globals.css";
import type { Metadata, Viewport } from "next";
import { direction } from "@toyverse/shared";
import { fontVariables } from "@/lib/fonts";
import { AdminProvider } from "@/admin/context";
import { at } from "@/admin/i18n";
import { adminLocale } from "@/admin/server";

/*
 * The admin is its own root layout: no storefront header, no shop theme, never indexed. The
 * palette is fixed and calm so the shop's theme never makes the admin hard to read.
 */
export async function generateMetadata(): Promise<Metadata> {
  const locale = await adminLocale();
  return {
    title: { default: at(locale, "adminTitle"), template: `%s | ${at(locale, "adminTitle")}` },
    robots: { index: false, follow: false },
    referrer: "no-referrer",
    icons: { icon: "/icon.svg" },
  };
}

export const viewport: Viewport = { themeColor: "#f5f3fa", width: "device-width", initialScale: 1 };

const PALETTE = {
  "--c-bg": "#f5f3fa",
  "--c-surface": "#ffffff",
  "--c-surface2": "#eeebf6",
  "--c-ink": "#221b35",
  "--c-muted": "#625b75",
  "--c-line": "#e1dcec",
  "--c-primary": "#5b3fd6",
  "--c-primary-ink": "#ffffff",
  "--c-accent": "#c8323a",
  "--c-accent-ink": "#ffffff",
  "--c-pop": "#ffc83d",
  "--r": "16px",
} as React.CSSProperties;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const locale = await adminLocale();
  return (
    <html lang={locale} dir={direction(locale)} className={fontVariables} data-font="clean" style={PALETTE} suppressHydrationWarning>
      <body>
        <AdminProvider locale={locale}>{children}</AdminProvider>
      </body>
    </html>
  );
}
