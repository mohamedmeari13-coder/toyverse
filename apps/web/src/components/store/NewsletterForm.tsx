"use client";

import { useId, useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { useSite } from "@/lib/site";

export function NewsletterForm() {
  const { t, locale } = useSite();
  const id = useId();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setState("busy");
        try {
          await api("/newsletter", { method: "POST", body: { email: String(f.get("email") ?? ""), consent: f.get("consent") === "on" }, locale });
          setState("sent");
        } catch (err) {
          setState("error");
          setMsg(err instanceof ApiError && err.status === 429 ? t("tooMany") : t("errorGeneric"));
        }
      }}
    >
      <h2 className="font-display text-lg font-bold">{t("newsletterTitle")}</h2>
      <p className="text-sm text-muted">{t("newsletterText")}</p>
      {state === "sent" ? (
        <p role="status" className="rounded-xl bg-surface p-3 text-sm font-semibold">
          {t("newsletterSent")}
        </p>
      ) : (
        <>
          <div className="flex gap-2">
            <label htmlFor={`${id}-e`} className="sr-only">
              {t("email")}
            </label>
            <input id={`${id}-e`} name="email" type="email" required autoComplete="email" className="input !min-h-11" placeholder={t("email")} />
            <button type="submit" className="btn btn-primary btn-sm shrink-0" disabled={state === "busy"}>
              {t("subscribe")}
            </button>
          </div>
          <label className="flex items-start gap-2 text-sm text-muted">
            <input type="checkbox" name="consent" required className="mt-1 size-4" />
            {t("newsletterConsent")}
          </label>
          {state === "error" && (
            <p role="alert" className="text-sm font-semibold text-accent">
              {msg}
            </p>
          )}
        </>
      )}
    </form>
  );
}
