"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { date, href, money, posterUrl } from "@/lib/format";
import { useSite } from "@/lib/site";
import type { Account, MyOrder } from "@/lib/types";

export function AccountPanel({ account: initial, orders }: { account: Account; orders: MyOrder[] }) {
  const { t, locale } = useSite();
  const id = useId();
  const [account, setAccount] = useState(initial);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [adding, setAdding] = useState(false);

  const fail = (e: unknown) => setMsg({ ok: false, text: e instanceof ApiError && e.code === "invalid_input" ? ((e.details ?? []).some((d) => d.path.includes("phone")) ? t("phoneRule") : (e.details ?? []).some((d) => d.path.includes("password")) ? t("passwordRule") : t("fixFields")) : e instanceof ApiError && e.status === 401 ? t("wrongLogin") : t("errorGeneric") });

  return (
    <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <section aria-labelledby={`${id}-o`} className="space-y-4">
        <h2 id={`${id}-o`} className="font-display text-2xl font-extrabold">
          {t("myOrders")}
        </h2>
        {orders.length === 0 ? (
          <p className="card p-6 text-muted">{t("noOrders")}</p>
        ) : (
          <ul className="space-y-3">
            {orders.map((o) => (
              <li key={o.number}>
                <Link href={href(locale, `/orders/${o.number}`)} className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5">
                  <span className="flex -space-x-4 rtl:space-x-reverse">
                    {o.items.slice(0, 3).map((it, i) => {
                      const img = posterUrl(it.toy);
                      return img ? <img key={i} src={img} alt="" width={56} height={56} className="size-14 rounded-full bg-surface-2 object-contain p-1 ring-2 ring-surface" /> : null;
                    })}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="num block font-bold">{o.number}</span>
                    <span className="block text-sm text-muted">
                      {date(o.createdAt, locale)} · {o.items.reduce((n, i) => n + i.quantity, 0)} × 🧸
                    </span>
                  </span>
                  <span className="text-end">
                    <span className="num block font-bold">{money(o.totalMinor, locale)}</span>
                    <span className="badge bg-surface-2 text-ink">{o.statusLabel}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="space-y-6">
        <section aria-labelledby={`${id}-d`} className="card space-y-4 p-5">
          <h2 id={`${id}-d`} className="font-display text-xl font-extrabold">
            {t("myDetails")}
          </h2>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              try {
                const r = await api<{ customer: Account }>("/account", { method: "PATCH", locale, body: { name: String(f.get("name")), phone: String(f.get("phone") || "") || undefined, marketingOptIn: f.get("marketing") === "on" } });
                setAccount(r.customer);
                setMsg({ ok: true, text: t("savedOk") });
              } catch (err) {
                fail(err);
              }
            }}
          >
            <label className="field">
              <span>{t("name")}</span>
              <input name="name" defaultValue={account.name} required minLength={2} className="input" autoComplete="name" />
            </label>
            <label className="field">
              <span>{t("email")}</span>
              <input value={account.email} readOnly dir="ltr" className="input opacity-70" />
            </label>
            <label className="field">
              <span>{t("phone")}</span>
              <input name="phone" defaultValue={account.phone ?? ""} dir="ltr" inputMode="tel" className="input" autoComplete="tel" />
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="marketing" defaultChecked={account.marketingOptIn} className="mt-0.5 size-5" />
              {t("marketingOptIn")}
            </label>
            <button type="submit" className="btn btn-primary btn-sm">
              {t("saveChanges")}
            </button>
          </form>
          {msg && (
            <p role={msg.ok ? "status" : "alert"} className={`text-sm font-semibold ${msg.ok ? "" : "text-accent"}`}>
              {msg.text}
            </p>
          )}
        </section>

        <section aria-labelledby={`${id}-a`} className="card space-y-3 p-5">
          <h2 id={`${id}-a`} className="font-display text-xl font-extrabold">
            {t("addresses")}
          </h2>
          <ul className="space-y-2">
            {account.addresses.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-3 rounded-xl bg-surface-2 p-3 text-sm">
                <span>
                  {a.label && <span className="block font-bold">{a.label}</span>}
                  {a.street} {a.building}
                  {a.apartment ? `/${a.apartment}` : ""}, {a.city}
                </span>
                <button
                  type="button"
                  className="font-semibold text-muted underline"
                  onClick={async () => {
                    try {
                      const r = await api<{ customer: Account }>(`/account/addresses/${a.id}`, { method: "DELETE", locale });
                      setAccount(r.customer);
                    } catch (err) {
                      fail(err);
                    }
                  }}
                >
                  {t("remove")}
                </button>
              </li>
            ))}
          </ul>
          {adding ? (
            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                try {
                  const r = await api<{ customer: Account }>("/account/addresses", {
                    method: "POST",
                    locale,
                    body: { label: String(f.get("label") || "") || undefined, city: String(f.get("city")), street: String(f.get("street")), building: String(f.get("building")), apartment: String(f.get("apartment") || "") || undefined, isDefault: account.addresses.length === 0 },
                  });
                  setAccount(r.customer);
                  setAdding(false);
                } catch (err) {
                  fail(err);
                }
              }}
            >
              <label className="field sm:col-span-2">
                <span>{t("addressLabel")}</span>
                <input name="label" maxLength={40} className="input" />
              </label>
              <label className="field">
                <span>{t("city")}</span>
                <input name="city" required minLength={2} className="input" autoComplete="address-level2" />
              </label>
              <label className="field">
                <span>{t("street")}</span>
                <input name="street" required minLength={2} className="input" autoComplete="address-line1" />
              </label>
              <label className="field">
                <span>{t("building")}</span>
                <input name="building" required className="input" />
              </label>
              <label className="field">
                <span>{t("apartment")}</span>
                <input name="apartment" className="input" />
              </label>
              <button type="submit" className="btn btn-primary btn-sm sm:col-span-2">
                {t("saveChanges")}
              </button>
            </form>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}>
              {t("addAddress")}
            </button>
          )}
        </section>

        <button
          type="button"
          className="btn btn-ghost w-full"
          onClick={async () => {
            await api("/account/logout", { method: "POST", locale }).catch(() => undefined);
            location.assign(href(locale, "/"));
          }}
        >
          {t("signOut")}
        </button>
      </div>
    </div>
  );
}
