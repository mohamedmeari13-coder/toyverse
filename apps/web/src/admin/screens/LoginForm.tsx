"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LOCALES, LOCALE_NAMES } from "@toyverse/shared";
import { adminApi, ApiError } from "../api";
import { useAdmin } from "../context";

/** Email and password, then the 6-digit code when the account has two-step sign-in. */
export function LoginForm() {
  const { t, locale, setLocale, staff, known, refreshMe } = useAdmin();
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get("next") ?? "/admin";
  // Only a path inside the admin: never an outside address.
  const next = raw.startsWith("/admin") && !raw.startsWith("//") ? raw : "/admin";
  const [step, setStep] = useState<"password" | "code">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (known && staff) router.replace(next);
  }, [known, staff, next, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminApi("/admin/auth/login", { method: "POST", body: { email, password, ...(step === "code" ? { code } : {}) } });
      const me = await refreshMe();
      if (me) router.replace(next);
    } catch (err) {
      const c = err instanceof ApiError ? err.code : "";
      if (c === "code_required") {
        setStep("code");
      } else if (c === "code_invalid") {
        setError(t("loginCodeBad"));
        setCode("");
      } else if (c === "bad_credentials") {
        setError(t("loginBad"));
        setStep("password");
      } else if (c === "locked" || c === "rate_limited") setError(t("loginLocked"));
      else setError(t("loginFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-svh place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between gap-3">
          <p className="font-display text-xl font-bold">
            TOYVERSE <span className="text-muted">· {t("adminTitle")}</span>
          </p>
          <label className="sr-only" htmlFor="login-lang">
            {t("language")}
          </label>
          <select id="login-lang" className="input !min-h-10 !w-auto !py-1 text-sm" value={locale} onChange={(e) => setLocale(e.target.value as typeof locale)}>
            {LOCALES.map((l) => (
              <option key={l} value={l}>
                {LOCALE_NAMES[l]}
              </option>
            ))}
          </select>
        </div>
        <form className="card space-y-5 p-6 sm:p-8" onSubmit={submit} noValidate={false}>
          <div>
            <h1 className="text-2xl font-bold">{t("loginTitle")}</h1>
            <p className="mt-1 text-muted">{step === "code" ? t("loginCodeIntro") : t("loginIntro")}</p>
          </div>
          {step === "password" ? (
            <>
              <label className="field">
                <span>{t("email")}</span>
                <input className="input" type="email" dir="ltr" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
              </label>
              <div className="field">
                <label htmlFor="login-password" className="text-sm font-semibold">
                  {t("password")}
                </label>
                <div className="relative">
                  <input id="login-password" className="input pe-12" type={show ? "text" : "password"} dir="ltr" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" className="absolute inset-y-0 end-2 my-auto h-9 rounded-full px-2 text-sm font-semibold text-muted hover:text-ink" aria-pressed={show} aria-label={t("showPassword")} onClick={() => setShow((s) => !s)}>
                    {show ? "🙈" : "👁"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <label className="field">
              <span>{t("loginCode")}</span>
              <input className="input num text-center text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
            </label>
          )}
          {error && (
            <p className="rounded-xl bg-[#fde0e0] px-4 py-3 text-sm font-semibold text-[#8a1c1c]" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? t("loading") : t("loginGo")}
          </button>
          {step === "code" && (
            <button type="button" className="btn btn-ghost btn-sm w-full" onClick={() => (setStep("password"), setCode(""), setError(""))}>
              {t("back")}
            </button>
          )}
        </form>
        <p className="mt-6 text-center text-sm">
          <a href={`/${locale}`} className="font-semibold text-muted underline hover:text-ink">
            {t("loginBack")}
          </a>
        </p>
      </div>
    </main>
  );
}
