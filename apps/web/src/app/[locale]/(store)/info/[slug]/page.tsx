import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@toyverse/shared";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { date } from "@/lib/format";
import { apiFind } from "@/lib/server-api";

type Props = { params: Promise<{ locale: string; slug: string }> };
interface Page {
  slug: string;
  title: string;
  body: string;
  updatedAt: string;
}

async function load(locale: "ar" | "he" | "en", slug: string) {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  return apiFind<Page>(`/api/v1/pages/${slug}`, { locale, revalidate: 120 });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const p = await load(locale, slug);
  return p ? { title: p.title, alternates: { canonical: `/${locale}/info/${p.slug}` } } : {};
}

/** Very small, safe formatting for the shop's own pages: paragraphs, "## " headings and "- " lists. */
function Body({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="prose-toy text-lg text-ink/85">
      {blocks.map((b, i) => {
        if (b.startsWith("## ")) return <h2 key={i}>{b.slice(3)}</h2>;
        const lines = b.split("\n");
        if (lines.every((l) => l.startsWith("- ")))
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>{l.slice(2)}</li>
              ))}
            </ul>
          );
        return <p key={i}>{b}</p>;
      })}
    </div>
  );
}

export default async function InfoPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const page = await load(locale, slug);
  if (!page) notFound();
  return (
    <div className="container-page max-w-3xl py-8">
      <Breadcrumbs locale={locale} trail={[{ name: page.title }]} />
      <h1 className="mb-2 font-display text-4xl font-extrabold">{page.title}</h1>
      <p className="mb-8 text-sm text-muted">{date(page.updatedAt, locale)}</p>
      <Body text={page.body} />
    </div>
  );
}
