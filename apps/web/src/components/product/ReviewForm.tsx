"use client";

import { useId, useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { useSite } from "@/lib/site";

export function ReviewForm({ slug }: { slug: string }) {
  const { t, locale } = useSite();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  if (state === "sent")
    return (
      <p role="status" className="rounded-toy bg-surface-2 p-4 font-semibold">
        {t("reviewThanks")}
      </p>
    );
  if (!open)
    return (
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(true)}>
        {t("writeReview")}
      </button>
    );
  return (
    <form
      className="card space-y-4 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setState("busy");
        try {
          await api(`/products/${slug}/reviews`, { method: "POST", locale, body: { name: String(f.get("name")), rating, title: String(f.get("title") || "") || undefined, body: String(f.get("body") || "") || undefined } });
          setState("sent");
        } catch (err) {
          setState("error");
          setError(err instanceof ApiError && err.status === 429 ? t("tooMany") : err instanceof ApiError ? err.message : t("errorGeneric"));
        }
      }}
    >
      <fieldset>
        <legend className="mb-2 font-semibold">{t("yourRating")}</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer text-3xl leading-none">
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <span aria-hidden="true" className={n <= rating ? "text-pop" : "text-line"}>
                ★
              </span>
              <span className="sr-only">{t("stars", { n })}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field" htmlFor={`${id}-n`}>
        <span>{t("reviewName")}</span>
        <input id={`${id}-n`} name="name" required minLength={2} maxLength={60} className="input" autoComplete="given-name" />
      </label>
      <label className="field" htmlFor={`${id}-t`}>
        <span>
          {t("reviewTitle")} <span className="font-normal text-muted">({t("optional")})</span>
        </span>
        <input id={`${id}-t`} name="title" maxLength={120} className="input" />
      </label>
      <label className="field" htmlFor={`${id}-b`}>
        <span>{t("reviewBody")}</span>
        <textarea id={`${id}-b`} name="body" maxLength={2000} className="input" />
      </label>
      {state === "error" && (
        <p role="alert" className="font-semibold text-accent">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={state === "busy"}>
        {t("sendReview")}
      </button>
    </form>
  );
}
