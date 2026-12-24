import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["ar", "he", "en"] as const;
const DEFAULT_LOCALE = "ar";
type Locale = (typeof LOCALES)[number];

function preferredLocale(req: NextRequest): Locale {
  const saved = req.cookies.get("tv_locale")?.value;
  if (saved && (LOCALES as readonly string[]).includes(saved)) return saved as Locale;
  for (const part of (req.headers.get("accept-language") ?? "").split(",")) {
    const tag = part.split(";")[0]!.trim().slice(0, 2).toLowerCase();
    if (tag === "iw") return "he";
    if ((LOCALES as readonly string[]).includes(tag)) return tag as Locale;
  }
  return DEFAULT_LOCALE;
}

/** Pictures and models may also come from the media CDN (MEDIA_PUBLIC_URL), when one is set. */
function mediaHost(): string {
  try {
    return process.env.MEDIA_PUBLIC_URL ? ` ${new URL(process.env.MEDIA_PUBLIC_URL).origin}` : "";
  } catch {
    return "";
  }
}

function contentSecurityPolicy(nonce: string): string {
  const dev = process.env.NODE_ENV === "development";
  const media = mediaHost();
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval': the 3D model decoders (Meshopt, Draco, Basis) are WebAssembly. No JS eval.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data:${media}`,
    "font-src 'self'",
    `connect-src 'self' blob: data:${media}`,
    `media-src 'self' blob:${media}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  const first = pathname.split("/")[1] ?? "";
  const isAdmin = first === "admin";

  // Every store page lives under a language prefix; bare paths go to the visitor's language.
  if (!isAdmin && !(LOCALES as readonly string[]).includes(first)) {
    const url = req.nextUrl.clone();
    url.pathname = `/${preferredLocale(req)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);
  requestHeaders.set("x-pathname", pathname);
  if (!isAdmin) requestHeaders.set("x-locale", first);
  // Staff open the storefront with ?preview=1 to see unpublished drafts (the API checks they are staff).
  const preview = searchParams.get("preview");
  let jar = (req.headers.get("cookie") ?? "").split(/;\s*/).filter(Boolean);
  if (preview) jar = jar.filter((c) => !c.startsWith("tv_preview="));
  if (preview === "1") jar.push("tv_preview=1");
  if (preview) requestHeaders.set("cookie", jar.join("; "));

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("content-security-policy", csp);
  if (!isAdmin && req.cookies.get("tv_locale")?.value !== first) res.cookies.set("tv_locale", first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  if (preview === "1") res.cookies.set("tv_preview", "1", { path: "/", httpOnly: true, sameSite: "strict" });
  if (preview === "0") res.cookies.delete("tv_preview");
  if (isAdmin) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!api/|media/|_next/|models/|library/|three/|favicon.ico|icon|apple-icon|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.[a-z0-9]+$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
