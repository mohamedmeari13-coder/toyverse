import type { MetadataRoute } from "next";

// Read at request time: one built image serves every store, each with its own address and indexing choice.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const site = process.env.PUBLIC_WEB_URL ?? "http://localhost:3090";
  // A demo or staging store asks not to be indexed at all (STORE_NOINDEX=1).
  if (process.env.STORE_NOINDEX === "1") return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/*/checkout", "/*/cart", "/*/account", "/*/orders/", "/*/sandbox-pay/", "/*/search"] }],
    sitemap: `${site}/sitemap.xml`,
  };
}
