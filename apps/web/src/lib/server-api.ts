import { cache } from "react";
import { cookies, headers } from "next/headers";
import type { Locale } from "@toyverse/shared";
import type { Category, HomeSection, PublicSettings } from "./types";

const API = process.env.API_INTERNAL_URL ?? "http://localhost:4090";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

interface GetOptions {
  locale: Locale;
  /** Send the visitor's cookies (cart, account, staff preview). Responses are then never cached. */
  session?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Seconds a public response may be reused. */
  revalidate?: number;
}

/** True while a staff member previews unpublished content (?preview=1, see proxy.ts). */
export const isPreview = cache(async () => (await cookies()).get("tv_preview")?.value === "1");

export async function apiGet<T>(path: string, opts: GetOptions): Promise<T> {
  const url = new URL(path, API);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  const preview = await isPreview();
  const session = opts.session || preview;
  if (preview) url.searchParams.set("preview", "1");
  const h: Record<string, string> = { accept: "application/json", "x-locale": opts.locale };
  if (session) {
    h.cookie = (await cookies()).toString();
    const fwd = (await headers()).get("x-forwarded-for");
    if (fwd) h["x-forwarded-for"] = fwd;
  }
  const res = await fetch(url, session ? { headers: h, cache: "no-store" } : { headers: h, next: { revalidate: opts.revalidate ?? 20 } });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(res.status, body?.error?.code ?? "error", body?.error?.message ?? res.statusText);
  }
  return (await res.json()) as T;
}

/** Like apiGet, but a 404 becomes null. */
export async function apiFind<T>(path: string, opts: GetOptions): Promise<T | null> {
  try {
    return await apiGet<T>(path, opts);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export const getSettings = cache((locale: Locale) => apiGet<PublicSettings>("/api/v1/settings/public", { locale }));
export const getCategories = cache((locale: Locale) => apiGet<Category[]>("/api/v1/categories", { locale, revalidate: 60 }));
export const getHome = cache((locale: Locale) => apiGet<{ sections: HomeSection[] }>("/api/v1/home", { locale }));

/** A public POST from the server (no visitor cookies), with the visitor's address for rate limits. */
export async function apiPost<T>(path: string, body: unknown, locale: Locale): Promise<T> {
  const h: Record<string, string> = { accept: "application/json", "content-type": "application/json", "x-locale": locale, "x-toyverse": "1" };
  const fwd = (await headers()).get("x-forwarded-for");
  if (fwd) h["x-forwarded-for"] = fwd;
  const res = await fetch(new URL(path, API), { method: "POST", headers: h, body: JSON.stringify(body), cache: "no-store" });
  if (!res.ok) {
    const b = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(res.status, b?.error?.code ?? "error", b?.error?.message ?? res.statusText);
  }
  return (await res.json()) as T;
}
