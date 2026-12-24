import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AGE_BANDS, INTEREST_KEYS, INTERESTS, isLocale, OCCASION_KEYS, OCCASIONS, pickText } from "@toyverse/shared";
import { GiftFinder, type GiftAnswers } from "@/components/flow/GiftFinder";
import { money } from "@/lib/format";
import { t } from "@/lib/messages";
import { apiPost } from "@/lib/server-api";
import type { GiftResult } from "@/lib/types";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: t(locale, "gfTitle"), description: t(locale, "gfIntro"), alternates: { canonical: `/${locale}/gift-finder` } };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function GiftFinderPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const sp = await searchParams;
  const interests = (Array.isArray(sp.interests) ? sp.interests : sp.interests ? [sp.interests] : []).filter((i): i is (typeof INTEREST_KEYS)[number] => (INTEREST_KEYS as string[]).includes(i)).slice(0, 4);
  const answers: GiftAnswers = {
    age: AGE_BANDS.some((b) => b.key === one(sp.age)) ? one(sp.age) : "",
    budget: /^\d{1,5}$/.test(one(sp.budget)) ? one(sp.budget) : "",
    interests,
    occasion: (OCCASION_KEYS as string[]).includes(one(sp.occasion)) ? one(sp.occasion) : "",
    setting: ["indoor", "outdoor"].includes(one(sp.setting)) ? one(sp.setting) : "",
  };
  const asked = Object.keys(sp).length > 0;
  let results: GiftResult[] | null = null;
  if (asked) {
    try {
      const res = await apiPost<{ results: GiftResult[] }>(
        "/api/v1/gift-finder",
        { age: answers.age || undefined, budgetMaxMinor: answers.budget ? Number(answers.budget) * 100 : undefined, interests: answers.interests.length ? answers.interests : undefined, occasion: answers.occasion || undefined, setting: answers.setting || undefined },
        locale,
      );
      results = res.results;
    } catch {
      results = null;
    }
  }
  const select = "input";
  return (
    <div className="container-page py-10">
      <header className="mx-auto mb-10 max-w-2xl text-center">
        <img src="/library/gift-box--purple.webp" alt="" width={140} height={140} className="float-toy mx-auto size-28 object-contain" />
        <h1 className="mt-2 font-display text-4xl font-extrabold sm:text-5xl">{t(locale, "gfTitle")}</h1>
        <p className="mt-3 text-lg text-muted">{t(locale, "gfIntro")}</p>
      </header>
      <GiftFinder initial={answers} initialResults={results} />
      <noscript>
        <form method="get" className="card mx-auto mt-8 grid max-w-3xl gap-4 p-6">
          <label className="field">
            <span>{t(locale, "gfAge")}</span>
            <select name="age" className={select} defaultValue={answers.age}>
              <option value="">{t(locale, "gfAny")}</option>
              {AGE_BANDS.map((b) => (
                <option key={b.key} value={b.key}>
                  {pickText(b.label, locale)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t(locale, "gfBudget")}</span>
            <select name="budget" className={select} defaultValue={answers.budget}>
              <option value="">{t(locale, "gfBudgetAny")}</option>
              {["50", "100", "200", "400"].map((v) => (
                <option key={v} value={v}>
                  {t(locale, "gfUpTo", { price: money(Number(v) * 100, locale) })}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend className="mb-2 font-semibold">{t(locale, "gfInterests")}</legend>
            <div className="flex flex-wrap gap-2">
              {INTEREST_KEYS.map((k) => (
                <label key={k} className="flex items-center gap-1.5">
                  <input type="checkbox" name="interests" value={k} defaultChecked={answers.interests.includes(k)} /> {pickText(INTERESTS[k], locale)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span>{t(locale, "gfOccasion")}</span>
            <select name="occasion" className={select} defaultValue={answers.occasion}>
              <option value="">{t(locale, "gfAny")}</option>
              {OCCASION_KEYS.map((k) => (
                <option key={k} value={k}>
                  {pickText(OCCASIONS[k], locale)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary">
            {t(locale, "gfShow")}
          </button>
        </form>
      </noscript>
    </div>
  );
}
