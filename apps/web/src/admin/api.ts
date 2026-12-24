"use client";

import { ApiError } from "@/lib/client-api";

export { ApiError };

/**
 * Admin calls to the API through this site's own /api/v1 (the staff cookie stays first-party).
 * Two answers are handled for every screen at once:
 *   401 staff_unauthorized → back to the sign-in page
 *   403 confirm_password   → ask for the password, confirm it, and try the same call again once
 */
type Hooks = { locale: () => string; confirmPassword: () => Promise<boolean>; signedOut: () => void };
let hooks: Hooks | null = null;
export function setAdminHooks(h: Hooks) {
  hooks = h;
}

async function raw<T>(path: string, init: { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = { "x-toyverse": "1", accept: "application/json" };
  const locale = hooks?.locale();
  if (locale) headers["x-locale"] = locale;
  let body: BodyInit | undefined;
  if (init.form) body = init.form;
  else if (init.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  const res = await fetch(`/api/v1${path}`, { method: init.method ?? "GET", headers, body, credentials: "same-origin", signal: init.signal, cache: "no-store" });
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const err = (data as { error?: { code: string; message: string; details?: { path: string; message: string }[] } } | null)?.error;
    throw new ApiError(res.status, err?.code ?? "error", err?.message ?? res.statusText, err?.details);
  }
  return data as T;
}

export async function adminApi<T>(path: string, init: { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal } = {}): Promise<T> {
  try {
    return await raw<T>(path, init);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && (err.code === "staff_unauthorized" || err.code === "unauthorized")) {
      hooks?.signedOut();
      throw err;
    }
    if (err instanceof ApiError && err.status === 403 && err.code === "confirm_password" && hooks) {
      // The dialog confirms the password itself (POST /admin/auth/confirm); then the call is tried again once.
      if (!(await hooks.confirmPassword())) throw err;
      return raw<T>(path, init);
    }
    throw err;
  }
}

/** Field messages from a validation error, keyed by the first part of their path. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || !err.details) return {};
  const out: Record<string, string> = {};
  for (const d of err.details) {
    const key = d.path.split(".").slice(0, 2).join(".");
    if (!out[key]) out[key] = d.message;
    const top = d.path.split(".")[0]!;
    if (!out[top]) out[top] = d.message;
  }
  return out;
}

/** Shekels typed by a person (12, 12.5, 12,90) to agorot; null when empty or not a number. */
export function toMinor(v: string): number | null {
  const s = v.replace(/[^\d.,-]/g, "").replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}
export const fromMinor = (m: number | null | undefined) => (m == null ? "" : (m / 100).toFixed(m % 100 === 0 ? 0 : 2));
