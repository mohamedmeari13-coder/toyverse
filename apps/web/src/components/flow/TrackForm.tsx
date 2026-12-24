"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { href } from "@/lib/format";
import { rememberOrder } from "@/lib/orders-local";
import { useSite } from "@/lib/site";

export function TrackForm({ number }: { number?: string }) {
  const { t, locale } = useSite();
  const id = useId();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card mx-auto max-w-lg space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        try {
          const o = await api<{ number: string; key: string }>("/orders/lookup", { method: "POST", body: { number: String(f.get("number")).trim().toUpperCase(), phone: String(f.get("phone")).trim() }, locale });
          rememberOrder(o.number, o.key);
          router.push(`${href(locale, `/orders/${o.number}`)}?key=${encodeURIComponent(o.key)}`);
        } catch (err) {
          setBusy(false);
          setError(err instanceof ApiError && err.status === 429 ? t("tooMany") : t("orderNotFound"));
        }
      }}
    >
      <label className="field" htmlFor={`${id}-n`}>
        <span>{t("orderNumber")}</span>
        <input id={`${id}-n`} name="number" defaultValue={number} required className="input uppercase" dir="ltr" placeholder="TV-10042" pattern="[A-Za-z]{2}-\d{4,9}" autoComplete="off" />
      </label>
      <label className="field" htmlFor={`${id}-p`}>
        <span>{t("phone")}</span>
        <input id={`${id}-p`} name="phone" required className="input" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="050-123-4567" />
      </label>
      {error && (
        <p role="alert" className="font-semibold text-accent">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {t("find")}
      </button>
    </form>
  );
}
