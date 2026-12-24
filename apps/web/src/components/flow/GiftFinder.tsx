"use client";

import { useState } from "react";
import { AGE_BANDS, INTERESTS, OCCASIONS, pickText } from "@toyverse/shared";
import { track } from "@/lib/analytics";
import { api, ApiError } from "@/lib/client-api";
import { useSite } from "@/lib/site";
import type { GiftResult } from "@/lib/types";
import { GiftReveal } from "@/scenes/GiftReveal";
import { useEffectiveQuality } from "@/three/quality";
import { money } from "@/lib/format";
import { ProductCard } from "../catalog/ProductCard";

export interface GiftAnswers {
  age: string;
  budget: string;
  interests: string[];
  occasion: string;
  setting: string;
}

const BUDGETS = ["50", "100", "200", "400", ""];

/**
 * The gift finder: five quick questions, one at a time, then toys ranked by how well they fit
 * (the scoring runs on the server, see packages/shared/src/giftfinder.ts). Without scripts the
 * same questions are one form that the server answers.
 */
export function GiftFinder({ initial, initialResults }: { initial: GiftAnswers; initialResults: GiftResult[] | null }) {
  const { t, locale, settings } = useSite();
  const quality = useEffectiveQuality();
  const [a, setA] = useState<GiftAnswers>(initial);
  const [step, setStep] = useState(0);
  const [results, setResults] = useState<GiftResult[] | null>(initialResults);
  const [opening, setOpening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const steps = ["age", "budget", "interests", "occasion", "setting"] as const;
  const total = steps.length;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = {
        age: a.age || undefined,
        budgetMaxMinor: a.budget ? Number(a.budget) * 100 : undefined,
        interests: a.interests.length ? a.interests : undefined,
        occasion: a.occasion || undefined,
        setting: a.setting || undefined,
      };
      const res = await api<{ results: GiftResult[] }>("/gift-finder", { method: "POST", body, locale });
      track("page_view", "gift_results");
      const params = new URLSearchParams();
      if (a.age) params.set("age", a.age);
      if (a.budget) params.set("budget", a.budget);
      for (const i of a.interests) params.append("interests", i);
      if (a.occasion) params.set("occasion", a.occasion);
      if (a.setting) params.set("setting", a.setting);
      history.replaceState(history.state, "", `?${params}`);
      const reveal = settings.experiences.giftOpening && quality !== "off" && res.results.length > 0;
      setResults(res.results);
      setOpening(reveal);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? t("tooMany") : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  const chip = (on: boolean) => `chip min-h-12 px-5 text-base ${on ? "!bg-primary !text-primary-ink !shadow-none" : ""}`;
  const name = steps[step]!;

  if (results) {
    return (
      <div>
        {opening ? (
          <GiftReveal onDone={() => setOpening(false)} />
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-3xl font-extrabold">{t("gfResults")}</h2>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setResults(null);
                  setStep(0);
                  history.replaceState(history.state, "", location.pathname);
                }}
              >
                {t("gfAgain")}
              </button>
            </div>
            {results.length === 0 ? (
              <p className="card p-8 text-center text-lg">{t("gfNone")}</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
                {results.map((r, i) => (
                  <li key={r.product.id} className="pop-in flex flex-col gap-2" style={{ animationDelay: `${i * 60}ms` }}>
                    <ProductCard product={r.product} locale={locale} />
                    <div className="px-1">
                      <p className="text-sm font-bold text-primary">{t("gfMatch", { n: r.match })}</p>
                      <ul className="text-sm text-muted">
                        {r.reasons.map((reason) => (
                          <li key={reason}>✓ {reason}</li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <form
      className="card mx-auto max-w-3xl p-6 sm:p-10"
      onSubmit={(e) => {
        e.preventDefault();
        if (step < total - 1) setStep(step + 1);
        else void run();
      }}
    >
      <p className="text-sm font-semibold text-muted" aria-live="polite">
        {t("gfStep", { n: step + 1, total })}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / total) * 100}%` }} />
      </div>
      <fieldset className="mt-6" key={name}>
        <legend className="pop-in font-display text-2xl font-extrabold sm:text-3xl">
          {name === "age" ? t("gfAge") : name === "budget" ? t("gfBudget") : name === "interests" ? t("gfInterests") : name === "occasion" ? t("gfOccasion") : t("gfSetting")}
        </legend>
        {name === "interests" && <p className="mt-1 text-muted">{t("gfInterestsHint")}</p>}
        <div className="mt-5 flex flex-wrap gap-2.5">
          {name === "age" &&
            [{ key: "", label: null }, ...AGE_BANDS].map((b) => (
              <button key={b.key || "any"} type="button" aria-pressed={a.age === b.key} className={chip(a.age === b.key)} onClick={() => setA({ ...a, age: b.key })}>
                {b.label ? pickText(b.label, locale) : t("gfAny")}
              </button>
            ))}
          {name === "budget" &&
            BUDGETS.map((v) => (
              <button key={v || "any"} type="button" aria-pressed={a.budget === v} className={chip(a.budget === v)} onClick={() => setA({ ...a, budget: v })}>
                {v ? t("gfUpTo", { price: money(Number(v) * 100, locale) }) : t("gfBudgetAny")}
              </button>
            ))}
          {name === "interests" &&
            (Object.keys(INTERESTS) as (keyof typeof INTERESTS)[]).map((k) => {
              const on = a.interests.includes(k);
              return (
                <button key={k} type="button" aria-pressed={on} className={chip(on)} disabled={!on && a.interests.length >= 4} onClick={() => setA({ ...a, interests: on ? a.interests.filter((x) => x !== k) : [...a.interests, k] })}>
                  {pickText(INTERESTS[k], locale)}
                </button>
              );
            })}
          {name === "occasion" &&
            [["", t("gfAny")] as const, ...(Object.keys(OCCASIONS) as (keyof typeof OCCASIONS)[]).map((k) => [k, pickText(OCCASIONS[k], locale)] as const)].map(([k, label]) => (
              <button key={k || "any"} type="button" aria-pressed={a.occasion === k} className={chip(a.occasion === k)} onClick={() => setA({ ...a, occasion: k })}>
                {label}
              </button>
            ))}
          {name === "setting" &&
            (
              [
                ["", t("gfAny")],
                ["indoor", t("indoor")],
                ["outdoor", t("outdoor")],
              ] as const
            ).map(([k, label]) => (
              <button key={k || "any"} type="button" aria-pressed={a.setting === k} className={chip(a.setting === k)} onClick={() => setA({ ...a, setting: k })}>
                {label}
              </button>
            ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="mt-4 font-semibold text-accent">
          {error}
        </p>
      )}
      <div className="mt-8 flex items-center justify-between gap-3">
        <button type="button" className="btn btn-ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
          {t("gfBack")}
        </button>
        <button type="submit" className="btn btn-primary min-w-40 text-lg" disabled={busy}>
          {step < total - 1 ? t("gfNext") : busy ? t("loading") : t("gfShow")}
        </button>
      </div>
    </form>
  );
}
