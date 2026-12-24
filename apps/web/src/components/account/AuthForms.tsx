"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { href } from "@/lib/format";
import { useSite } from "@/lib/site";

/** Only paths on this site may be returned to after signing in. */
function safeNext(next: string | null, fallback: string) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : fallback;
}

/** The words for a refused form: which field, in the visitor's language. */
function fieldError(err: unknown, t: ReturnType<typeof useSite>["t"]): string {
  if (!(err instanceof ApiError)) return t("errorGeneric");
  if (err.status === 429) return t("tooMany");
  if (err.code === "invalid_input") {
    const paths = (err.details ?? []).map((d) => d.path);
    if (paths.some((p) => p.includes("password"))) return t("passwordRule");
    if (paths.some((p) => p.includes("phone"))) return t("phoneRule");
    return t("fixFields");
  }
  return err.message || t("errorGeneric");
}

function useForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return { busy, setBusy, error, setError };
}

const Err = ({ text }: { text: string | null }) =>
  text ? (
    <p role="alert" className="rounded-xl bg-accent/10 p-3 text-sm font-semibold text-accent">
      {text}
    </p>
  ) : null;

export function LoginForm() {
  const { t, locale } = useSite();
  const id = useId();
  const sp = useSearchParams();
  const { busy, setBusy, error, setError } = useForm();
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        try {
          await api("/account/login", { method: "POST", body: { email: String(f.get("email")), password: String(f.get("password")) }, locale });
          // A full load, so the cart and saved toys of the account are picked up everywhere.
          location.assign(safeNext(sp.get("next"), href(locale, "/account")));
        } catch (err) {
          setBusy(false);
          setError(err instanceof ApiError && err.status === 429 ? t("tooMany") : t("wrongLogin"));
        }
      }}
    >
      <label className="field" htmlFor={`${id}-e`}>
        <span>{t("email")}</span>
        <input id={`${id}-e`} name="email" type="email" required autoComplete="email" dir="ltr" className="input" />
      </label>
      <label className="field" htmlFor={`${id}-p`}>
        <span>{t("password")}</span>
        <input id={`${id}-p`} name="password" type="password" required autoComplete="current-password" dir="ltr" className="input" />
      </label>
      <Err text={error} />
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {t("signInTitle")}
      </button>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <Link href={href(locale, "/account/forgot")} className="font-semibold text-primary underline">
          {t("forgot")}
        </Link>
        <Link href={`${href(locale, "/account/register")}${sp.get("next") ? `?next=${encodeURIComponent(sp.get("next")!)}` : ""}`} className="font-semibold text-primary underline">
          {t("registerCta")}
        </Link>
      </div>
    </form>
  );
}

export function RegisterForm() {
  const { t, locale } = useSite();
  const id = useId();
  const sp = useSearchParams();
  const { busy, setBusy, error, setError } = useForm();
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        try {
          await api("/account/register", {
            method: "POST",
            locale,
            body: { name: String(f.get("name")), email: String(f.get("email")), phone: String(f.get("phone") || "") || undefined, password: String(f.get("password")), locale, marketingOptIn: f.get("marketing") === "on" },
          });
          location.assign(safeNext(sp.get("next"), href(locale, "/account")));
        } catch (err) {
          setBusy(false);
          setError(err instanceof ApiError && err.code === "email_taken" ? t("emailTaken") : fieldError(err, t));
        }
      }}
    >
      <label className="field" htmlFor={`${id}-n`}>
        <span>{t("name")}</span>
        <input id={`${id}-n`} name="name" required minLength={2} maxLength={100} autoComplete="name" className="input" />
      </label>
      <label className="field" htmlFor={`${id}-e`}>
        <span>{t("email")}</span>
        <input id={`${id}-e`} name="email" type="email" required autoComplete="email" dir="ltr" className="input" />
      </label>
      <label className="field" htmlFor={`${id}-ph`}>
        <span>
          {t("phone")} <span className="font-normal text-muted">({t("optional")})</span>
        </span>
        <input id={`${id}-ph`} name="phone" inputMode="tel" autoComplete="tel" dir="ltr" className="input" placeholder="050-123-4567" />
      </label>
      <label className="field" htmlFor={`${id}-p`}>
        <span>{t("newPassword")}</span>
        <input id={`${id}-p`} name="password" type="password" required minLength={10} autoComplete="new-password" dir="ltr" className="input" />
      </label>
      <label className="flex items-start gap-3 text-sm text-muted">
        <input type="checkbox" name="marketing" className="mt-0.5 size-5" />
        {t("marketingOptIn")}
      </label>
      <Err text={error} />
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {t("registerTitle")}
      </button>
      <Link href={href(locale, "/account/login")} className="block text-center text-sm font-semibold text-primary underline">
        {t("haveAccount")}
      </Link>
    </form>
  );
}

export function ForgotForm() {
  const { t, locale } = useSite();
  const id = useId();
  const [sent, setSent] = useState(false);
  const { busy, setBusy, error, setError } = useForm();
  if (sent)
    return (
      <p role="status" className="rounded-xl bg-surface-2 p-4 font-semibold">
        {t("forgotSent")}
      </p>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await api("/account/password/forgot", { method: "POST", body: { email: String(new FormData(e.currentTarget).get("email")) }, locale });
          setSent(true);
        } catch (err) {
          setBusy(false);
          setError(err instanceof ApiError && err.status === 429 ? t("tooMany") : t("errorGeneric"));
        }
      }}
    >
      <label className="field" htmlFor={`${id}-e`}>
        <span>{t("email")}</span>
        <input id={`${id}-e`} name="email" type="email" required autoComplete="email" dir="ltr" className="input" />
      </label>
      <Err text={error} />
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {t("sendLink")}
      </button>
    </form>
  );
}

export function ResetForm() {
  const { t, locale } = useSite();
  const id = useId();
  const sp = useSearchParams();
  const [done, setDone] = useState(false);
  const { busy, setBusy, error, setError } = useForm();
  const token = sp.get("token") ?? "";
  if (done)
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-xl bg-surface-2 p-4 font-semibold">
          {t("resetDone")}
        </p>
        <Link href={href(locale, "/account/login")} className="btn btn-primary w-full">
          {t("signInTitle")}
        </Link>
      </div>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await api("/account/password/reset", { method: "POST", body: { token, password: String(new FormData(e.currentTarget).get("password")) }, locale });
          setDone(true);
        } catch (err) {
          setBusy(false);
          setError(err instanceof ApiError && (err.code === "invalid_input" || err.status === 429) ? fieldError(err, t) : t("resetInvalid"));
        }
      }}
    >
      <label className="field" htmlFor={`${id}-p`}>
        <span>{t("newPassword")}</span>
        <input id={`${id}-p`} name="password" type="password" required minLength={10} autoComplete="new-password" dir="ltr" className="input" />
      </label>
      <Err text={error} />
      <button type="submit" className="btn btn-primary w-full" disabled={busy || !token}>
        {t("setPassword")}
      </button>
    </form>
  );
}
