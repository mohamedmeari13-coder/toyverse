"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { THEME_KEYS, THEMES, pickText, type SettingKey, type SettingValue } from "@toyverse/shared";
import { useAdmin } from "../context";
import { useSaveSetting, useSettings } from "../settings";
import { ErrorBox, LangText, Loading, TextField, Toggle } from "../ui";

const STEPS = ["welcomeStepShop", "welcomeStepLook", "welcomeStepSelling", "welcomeStepDone"] as const;

/** The first-run wizard: the few settings a shop needs before it opens, then where to go next. */
export function Welcome() {
  const { t, locale } = useAdmin();
  const { all, error, refresh } = useSettings();
  const { busy, errors, save } = useSaveSetting();
  const [step, setStep] = useState(0);
  const [store, setStore] = useState<SettingValue<"store"> | null>(null);
  const [theme, setTheme] = useState<SettingValue<"theme"> | null>(null);
  const [checkout, setCheckout] = useState<SettingValue<"checkout"> | null>(null);
  useEffect(() => {
    if (all) {
      setStore(all.store);
      setTheme(all.theme);
      setCheckout(all.checkout);
    }
  }, [all]);

  if (error && !all) return <ErrorBox error={error} retry={refresh} />;
  if (!store || !theme || !checkout) return <Loading />;

  async function next<K extends SettingKey>(key: K, value: SettingValue<K>) {
    if (await save(key, value)) setStep((s) => s + 1);
  }
  async function finish() {
    await save("onboarding", { done: true });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold">{t("welcomeTitle")}</h1>
      <p className="mt-1 text-muted">{t("welcomeIntro")}</p>
      <ol className="my-6 grid grid-cols-4 gap-2" aria-label={t("steps")}>
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} className={`rounded-full px-3 py-1.5 text-center text-xs font-bold sm:text-sm ${i === step ? "bg-primary text-primary-ink" : i < step ? "bg-[#dcfce7] text-[#14532d]" : "bg-surface-2 text-muted"}`}>
            {i < step ? "✓ " : `${i + 1}. `}
            {t(s)}
          </li>
        ))}
      </ol>

      <section className="card p-6">
        {step === 0 && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void next("store", store);
            }}
          >
            <LangText label={t("shopName")} value={store.name} onChange={(name) => setStore({ ...store, name })} required maxLength={80} error={errors.name} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label={t("phone")} value={store.phone} onChange={(phone) => setStore({ ...store, phone })} dir="ltr" inputMode="tel" maxLength={30} />
              <TextField label="WhatsApp" value={store.whatsapp} onChange={(whatsapp) => setStore({ ...store, whatsapp })} dir="ltr" inputMode="tel" maxLength={30} hint={t("whatsappHint")} />
            </div>
            <LangText label={t("city")} value={store.city} onChange={(city) => setStore({ ...store, city })} maxLength={80} />
            <LangText label={t("openingHours")} value={store.hours} onChange={(hours) => setStore({ ...store, hours })} multiline rows={2} maxLength={300} />
            <Nav busy={busy} />
          </form>
        )}
        {step === 1 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void next("theme", theme);
            }}
          >
            <fieldset>
              <legend className="mb-3 font-semibold">{t("themePreset")}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {THEME_KEYS.map((k) => {
                  const p = THEMES[k];
                  return (
                    <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 ${theme.preset === k ? "border-primary ring-4 ring-primary/20" : "border-line"}`}>
                      <input type="radio" name="w-preset" className="sr-only" checked={theme.preset === k} onChange={() => setTheme({ ...theme, preset: k, primary: "", accent: "", background: "", ink: "" })} />
                      <span className="flex shrink-0 gap-1" aria-hidden>
                        {[p.colors.primary, p.colors.accent, p.colors.pop].map((c) => (
                          <span key={c} className="size-6 rounded-full border border-line" style={{ background: c }} />
                        ))}
                      </span>
                      <span>
                        <span className="block font-bold">{pickText(p.name, locale)}</span>
                        <span className="block text-xs text-muted">{pickText(p.description, locale)}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <Nav busy={busy} back={() => setStep(0)} />
          </form>
        )}
        {step === 2 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void next("checkout", checkout);
            }}
          >
            <div className="divide-y divide-line">
              <Toggle label={t("delivery")} hint={t("deliveryToggleHint")} checked={checkout.delivery} onChange={(delivery) => setCheckout({ ...checkout, delivery })} />
              <Toggle label={t("pickup")} hint={t("pickupToggleHint")} checked={checkout.pickup} onChange={(pickup) => setCheckout({ ...checkout, pickup })} />
              <Toggle label={t("onlinePayment")} hint={t("onlinePaymentHint")} checked={checkout.onlinePayment} onChange={(onlinePayment) => setCheckout({ ...checkout, onlinePayment })} />
              <Toggle label={t("cashOnDelivery")} hint={t("cashOnDeliveryHint")} checked={checkout.cashOnDelivery} onChange={(cashOnDelivery) => setCheckout({ ...checkout, cashOnDelivery })} />
              <Toggle label={t("whatsappOrdering")} hint={t("whatsappOrderingHint")} checked={checkout.whatsappOrdering} onChange={(whatsappOrdering) => setCheckout({ ...checkout, whatsappOrdering })} />
            </div>
            <Nav busy={busy} back={() => setStep(1)} />
          </form>
        )}
        {step === 3 && (
          <div>
            <p className="text-lg font-bold">{t("welcomeReady")}</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["/admin/products/new", "welcomeAddToy"],
                  ["/admin/delivery", "welcomeDelivery"],
                  ["/admin/data", "welcomeImport"],
                  ["/admin/team", "welcomeTeam"],
                  ["/admin/account", "welcomeTwoStep"],
                  ["/admin/system", "welcomePayments"],
                ] as const
              ).map(([href, key]) => (
                <li key={href}>
                  <Link href={href} onClick={finish} className="block rounded-xl border border-line p-4 font-semibold hover:border-primary hover:text-primary">
                    {t(key)} →
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex justify-between">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(2)}>
                {t("back")}
              </button>
              <Link href="/admin" className="btn btn-primary btn-sm" onClick={finish}>
                {t("welcomeFinish")}
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Nav({ busy, back }: { busy: boolean; back?: () => void }) {
  const { t } = useAdmin();
  return (
    <div className="mt-6 flex justify-between gap-2">
      {back ? (
        <button type="button" className="btn btn-ghost btn-sm" onClick={back}>
          {t("back")}
        </button>
      ) : (
        <span />
      )}
      <button className="btn btn-primary btn-sm" disabled={busy}>
        {busy ? t("saving") : t("saveContinue")}
      </button>
    </div>
  );
}
