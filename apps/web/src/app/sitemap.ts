import type { MetadataRoute } from "next";
import { LOCALES } from "@toyverse/shared";

const API = process.env.API_INTERNAL_URL ?? "http://localhost:4090";

// Built when asked for (not during "next build", when the API may not be running); the catalogue
// requests below are cached for an hour.
export const dynamic = "force-dynamic";

/** Every language version of the home page, categories, toys and information pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.PUBLIC_WEB_URL ?? "http://localhost:3090").replace(/\/$/, "");
  const get = async <T,>(path: string): Promise<T | null> => {
    try {
      const r = await fetch(`${API}${path}`, { headers: { accept: "application/json", "x-locale": "en" }, next: { revalidate: 3600 } });
      return r.ok ? ((await r.json()) as T) : null;
    } catch {
      return null;
    }
  };
  const [cats, first] = await Promise.all([get<{ slug: string }[]>("/api/v1/categories"), get<{ pages: number; products: { slug: string }[] }>("/api/v1/products?pageSize=60&page=1")]);
  const products = [...(first?.products ?? [])];
  for (let p = 2; p <= Math.min(first?.pages ?? 1, 30); p++) products.push(...((await get<{ products: { slug: string }[] }>(`/api/v1/products?pageSize=60&page=${p}`))?.products ?? []));
  const paths = ["", "/products", "/gift-finder", "/playground", "/sets", "/track", ...(cats ?? []).map((c) => `/c/${c.slug}`), ...products.map((p) => `/p/${p.slug}`), ...["delivery", "returns", "terms", "privacy", "accessibility", "about"].map((s) => `/info/${s}`)];
  return paths.map((path) => ({
    url: `${site}/ar${path}`,
    changeFrequency: path.startsWith("/p/") ? "weekly" : "daily",
    priority: path === "" ? 1 : path.startsWith("/c/") ? 0.8 : 0.6,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `${site}/${l}${path}`])) },
  }));
}
