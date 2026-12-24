import "../globals.css";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { direction, isLocale, LOCALES, pickText } from "@toyverse/shared";
import { fontVariables } from "@/lib/fonts";
import { getSettings, isPreview } from "@/lib/server-api";
import { SiteProvider } from "@/lib/site";
import { QualityBoot } from "@/components/store/QualityBoot";

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const s = await getSettings(locale);
  const name = pickText(s.store.name, locale) || "TOYVERSE";
  const tagline = pickText(s.seo.description, locale) || pickText(s.store.tagline, locale);
  return {
    metadataBase: new URL(process.env.PUBLIC_WEB_URL ?? "http://localhost:3090"),
    title: { default: pickText(s.seo.title, locale) || `${name}: ${tagline}`, template: `%s | ${name}` },
    description: tagline,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])) },
    openGraph: { siteName: name, locale, type: "website" },
    robots: s.store.demoBanner || (await isPreview()) ? { index: false, follow: false } : undefined,
    icons: { icon: s.logoUrl ?? "/icon.svg" },
  };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { locale } = await params;
  const s = isLocale(locale) ? await getSettings(locale) : null;
  return { themeColor: s?.resolvedTheme.colors.bg ?? "#fff8ef", width: "device-width", initialScale: 1 };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const settings = await getSettings(locale);
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const c = settings.resolvedTheme.colors;
  const radius = settings.theme.radius === "preset" || !settings.theme.radius ? settings.resolvedTheme.radius : Number(settings.theme.radius) || settings.resolvedTheme.radius;
  const font = settings.theme.fontDisplay && settings.theme.fontDisplay !== "preset" ? settings.theme.fontDisplay : settings.resolvedTheme.font;
  const vars = {
    "--c-bg": c.bg,
    "--c-surface": c.surface,
    "--c-surface2": c.surface2,
    "--c-ink": c.ink,
    "--c-muted": c.muted,
    "--c-line": c.line,
    "--c-primary": c.primary,
    "--c-primary-ink": c.primaryInk,
    "--c-accent": c.accent,
    "--c-accent-ink": c.accentInk,
    "--c-pop": c.pop,
    "--r": `${radius}px`,
  } as React.CSSProperties;
  return (
    <html lang={locale} dir={direction(locale)} className={fontVariables} data-font={font} data-theme={settings.resolvedTheme.key} style={vars} suppressHydrationWarning>
      <body>
        <SiteProvider locale={locale} settings={settings}>
          <QualityBoot limit={settings.experiences.maxQuality} nonce={nonce} />
          {children}
        </SiteProvider>
      </body>
    </html>
  );
}
