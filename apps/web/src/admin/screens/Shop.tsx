"use client";

import { useEffect, useState } from "react";
import { HOME_SECTION_TYPES, QUALITY_LEVELS, THEME_KEYS, THEMES, pickText, type HomeSection, type HomeSectionType, type LocalizedText } from "@toyverse/shared";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import type { AdminKey } from "../i18n";
import { MediaPicker } from "../MediaPicker";
import { SettingCard, useSettings } from "../settings";
import { ErrorBox, LangText, Loading, NumberField, PageHeader, SelectField, Toggle, useData } from "../ui";
import { ProductSearch } from "./ProductEditor";

const COLOR_KEYS = ["primary", "accent", "background", "ink"] as const;
const PRESET_COLOR: Record<(typeof COLOR_KEYS)[number], "primary" | "accent" | "bg" | "ink"> = { primary: "primary", accent: "accent", background: "bg", ink: "ink" };

/** WCAG contrast of two hex colours (for a warning under the colour pickers). */
function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

export function Appearance() {
  const { t, locale } = useAdmin();
  const { all, error, refresh } = useSettings();
  const pub = useData<{ logoUrl: string | null }>("/settings/public");
  const [picking, setPicking] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  useEffect(() => {
    if (pub.data) setLogoUrl(pub.data.logoUrl);
  }, [pub.data]);
  if (error && !all) return <ErrorBox error={error} retry={refresh} />;
  if (!all) return <Loading />;

  return (
    <>
      <PageHeader
        title={t("navAppearance")}
        subtitle={t("appearanceIntro")}
        actions={
          <a className="btn btn-ghost btn-sm" href={`/${locale}?preview=1`} target="_blank" rel="noopener">
            {t("viewShop")} ↗
          </a>
        }
      />
      <SettingCard k="theme" value={all.theme} title={t("lookAndColours")}>
        {(d, patch) => {
          const preset = THEMES[d.preset];
          const colour = (k: (typeof COLOR_KEYS)[number]) => d[k] || preset.colors[PRESET_COLOR[k]];
          const ratio = contrast(colour("primary"), "#ffffff");
          const inkRatio = contrast(colour("ink"), colour("background"));
          return (
            <div className="space-y-6">
              <fieldset>
                <legend className="mb-3 font-semibold">{t("themePreset")}</legend>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {THEME_KEYS.map((k) => {
                    const p = THEMES[k];
                    const on = d.preset === k;
                    return (
                      <label key={k} className={`relative cursor-pointer overflow-hidden rounded-2xl border-2 transition ${on ? "border-primary ring-4 ring-primary/20" : "border-line hover:border-muted"}`}>
                        <input type="radio" name="preset" className="sr-only" checked={on} onChange={() => patch({ preset: k, primary: "", accent: "", background: "", ink: "" })} />
                        <span className="block h-20" style={{ background: `linear-gradient(180deg, ${p.scene.skyTop}, ${p.scene.skyBottom})` }} aria-hidden>
                          <span className="flex h-full items-end gap-1.5 p-3">
                            {[p.colors.primary, p.colors.accent, p.colors.pop, ...p.scene.palette.slice(0, 3)].map((c, i) => (
                              <span key={i} className="size-5 rounded-full border-2 border-white/80" style={{ background: c }} />
                            ))}
                          </span>
                        </span>
                        <span className="block p-3" style={{ background: p.colors.bg, color: p.colors.ink }}>
                          <span className="block font-bold">{pickText(p.name, locale)}</span>
                          <span className="block text-xs opacity-75">{pickText(p.description, locale)}</span>
                        </span>
                        {on && <span className="absolute end-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-ink">✓ {t("chosen")}</span>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-1 font-semibold">{t("ownColours")}</legend>
                <p className="mb-3 text-sm text-muted">{t("ownColoursHint")}</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {COLOR_KEYS.map((k) => (
                    <div key={k} className="flex items-center gap-3 rounded-xl border border-line p-3">
                      <input type="color" className="size-11 shrink-0 cursor-pointer rounded-lg border border-line bg-transparent" value={colour(k)} aria-label={t(`colour_${k}` as AdminKey)} onChange={(e) => patch({ [k]: e.target.value } as Partial<typeof d>)} />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{t(`colour_${k}` as AdminKey)}</span>
                        <span className="num block text-xs text-muted" dir="ltr">
                          {colour(k)}
                        </span>
                        {d[k] && (
                          <button type="button" className="text-xs font-semibold text-primary underline" onClick={() => patch({ [k]: "" } as Partial<typeof d>)}>
                            {t("usePresetColour")}
                          </button>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                {(ratio < 4.5 || inkRatio < 4.5) && (
                  <p className="mt-3 rounded-xl bg-[#fff1c7] p-3 text-sm font-semibold text-[#7a4b00]" role="status">
                    ⚠ {ratio < 4.5 ? t("lowContrastButton", { n: ratio.toFixed(1) }) : t("lowContrastText", { n: inkRatio.toFixed(1) })}
                  </p>
                )}
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField
                  label={t("headingFont")}
                  value={d.fontDisplay}
                  onChange={(fontDisplay) => patch({ fontDisplay })}
                  options={(["preset", "playful", "chunky", "clean", "soft"] as const).map((v) => ({ value: v, label: t(`font_${v}` as AdminKey) }))}
                />
                <SelectField label={t("corners")} value={d.radius} onChange={(radius) => patch({ radius })} options={(["preset", "square", "soft", "round"] as const).map((v) => ({ value: v, label: t(`radius_${v}` as AdminKey) }))} />
              </div>

              <div>
                <p className="mb-2 font-semibold">{t("logo")}</p>
                <div className="flex flex-wrap items-center gap-4">
                  <span className="grid h-20 w-40 place-items-center rounded-xl border border-line bg-white p-2">
                    {d.logoMediaId && logoUrl ? (
                      <img src={logoUrl} alt={t("logo")} className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="text-sm text-muted">{t("logoNone")}</span>
                    )}
                  </span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicking(true)}>
                    {d.logoMediaId ? t("change") : t("chooseLogo")}
                  </button>
                  {d.logoMediaId && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => patch({ logoMediaId: "" })}>
                      {t("remove")}
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs text-muted">{t("logoHint")}</p>
                <MediaPicker
                  open={picking}
                  onClose={() => setPicking(false)}
                  onPick={([m]) => {
                    setPicking(false);
                    if (m) {
                      setLogoUrl(m.url);
                      patch({ logoMediaId: m.id });
                    }
                  }}
                />
              </div>
            </div>
          );
        }}
      </SettingCard>
    </>
  );
}

const EXPERIENCES = ["hero3d", "categoryScenes", "playground", "productViewer", "giftOpening", "particles", "effects"] as const;

export function Experiences() {
  const { t } = useAdmin();
  const { all, error, refresh } = useSettings();
  if (error && !all) return <ErrorBox error={error} retry={refresh} />;
  if (!all) return <Loading />;
  return (
    <>
      <PageHeader title={t("navExperiences")} subtitle={t("experiencesIntro")} />
      <div className="max-w-3xl">
        <SettingCard k="experiences" value={all.experiences} title={t("threeDSwitches")} intro={t("threeDSwitchesIntro")}>
          {(d, patch) => (
            <div className="divide-y divide-line">
              {EXPERIENCES.map((k) => (
                <Toggle key={k} label={t(`exp_${k}` as AdminKey)} hint={t(`exp_${k}_hint` as AdminKey)} checked={d[k]} onChange={(v) => patch({ [k]: v } as Partial<typeof d>)} />
              ))}
              <div className="pt-4">
                <SelectField label={t("maxQuality")} hint={t("maxQualityHint")} value={d.maxQuality} onChange={(maxQuality) => patch({ maxQuality })} options={QUALITY_LEVELS.map((q) => ({ value: q, label: t(`quality_${q}` as AdminKey) }))} />
              </div>
            </div>
          )}
        </SettingCard>
      </div>
    </>
  );
}

const SECTION_HAS_SOURCE: HomeSectionType[] = ["featured"];
const SECTION_HAS_TEXT: HomeSectionType[] = ["hero", "categories", "featured", "giftFinder", "newArrivals", "bundles", "bestSellers", "story"];

export function Homepage() {
  const { t, locale } = useAdmin();
  const { all, error, refresh } = useSettings();
  const cats = useData<{ slug: string; name: LocalizedText }[]>("/admin/categories");
  const [open, setOpen] = useState<number | null>(null);
  if (error && !all) return <ErrorBox error={error} retry={refresh} />;
  if (!all) return <Loading />;
  return (
    <>
      <PageHeader
        title={t("navHome")}
        subtitle={t("homepageIntro")}
        actions={
          <a className="btn btn-ghost btn-sm" href={`/${locale}?preview=1`} target="_blank" rel="noopener">
            {t("viewShop")} ↗
          </a>
        }
      />
      <div className="max-w-3xl">
        <SettingCard k="home" value={all.home} title={t("homeSections")} intro={t("homeSectionsIntro")}>
          {(d, patch) => {
            const set = (sections: HomeSection[]) => patch({ sections });
            const move = (i: number, by: number) => {
              const next = [...d.sections];
              const [x] = next.splice(i, 1);
              next.splice(i + by, 0, x!);
              set(next);
              if (open === i) setOpen(i + by);
            };
            const missing = HOME_SECTION_TYPES.filter((ty) => !d.sections.some((s) => s.type === ty));
            return (
              <>
                <ol className="space-y-2">
                  {d.sections.map((s, i) => (
                    <li key={`${s.type}-${i}`} className={`rounded-xl border ${s.enabled ? "border-line bg-surface" : "border-dashed border-line bg-surface-2"}`}>
                      <div className="flex flex-wrap items-center gap-2 p-3">
                        <span className="num w-6 text-center text-sm text-muted">{i + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{t(`sec_${s.type}` as AdminKey)}</span>
                          <span className="block truncate text-xs text-muted">{pickText(s.title, locale) || t(`sec_${s.type}_hint` as AdminKey)}</span>
                        </span>
                        <label className="flex items-center gap-1.5 text-sm font-semibold">
                          <input type="checkbox" checked={s.enabled} onChange={(e) => set(d.sections.map((x, j) => (j === i ? { ...x, enabled: e.target.checked } : x)))} />
                          {t("show")}
                        </label>
                        <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-2.5" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("moveUp")}>
                          ↑
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-2.5" onClick={() => move(i, 1)} disabled={i === d.sections.length - 1} aria-label={t("moveDown")}>
                          ↓
                        </button>
                        {SECTION_HAS_TEXT.includes(s.type) ? (
                          <button type="button" className="btn btn-ghost btn-sm !min-h-9" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                            {t("edit")}
                          </button>
                        ) : (
                          <span className="btn btn-ghost btn-sm invisible !min-h-9" aria-hidden>
                            {t("edit")}
                          </span>
                        )}
                        <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-2.5" onClick={() => set(d.sections.filter((_, j) => j !== i))} aria-label={t("remove")}>
                          ✕
                        </button>
                      </div>
                      {open === i && (
                        <div className="space-y-3 border-t border-line p-4">
                          <LangText label={t("sectionTitle")} value={s.title} onChange={(title) => set(d.sections.map((x, j) => (j === i ? { ...x, title } : x)))} maxLength={120} hint={t("sectionTitleHint")} />
                          <LangText label={t("sectionSubtitle")} value={s.subtitle} onChange={(subtitle) => set(d.sections.map((x, j) => (j === i ? { ...x, subtitle } : x)))} maxLength={300} />
                          {SECTION_HAS_SOURCE.includes(s.type) && (
                            <SelectField
                              label={t("sectionSource")}
                              value={s.source}
                              onChange={(source) => set(d.sections.map((x, j) => (j === i ? { ...x, source } : x)))}
                              options={[{ value: "", label: t("sectionSourceFeatured") }, ...(cats.data ?? []).map((c) => ({ value: c.slug, label: pickText(c.name, locale) }))]}
                            />
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
                {missing.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-muted">{t("addSection")}:</span>
                    {missing.map((ty) => (
                      <button key={ty} type="button" className="chip !min-h-9 !text-sm" onClick={() => set([...d.sections, { type: ty, enabled: true, title: {}, subtitle: {}, source: "" }])}>
                        + {t(`sec_${ty}` as AdminKey)}
                      </button>
                    ))}
                  </div>
                )}
              </>
            );
          }}
        </SettingCard>
      </div>
    </>
  );
}

const WEIGHTS = ["age", "budget", "interests", "skills", "setting", "occasion", "category", "rating"] as const;

export function GiftFinderSettings() {
  const { t, locale } = useAdmin();
  const { all, error, refresh } = useSettings();
  const cats = useData<{ id: string; name: LocalizedText }[]>("/admin/categories");
  const [search, setSearch] = useState<"boost" | "exclude" | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const ids = all ? [...Object.keys(all.giftFinder.boostProducts), ...all.giftFinder.excludeProducts] : [];
  const idKey = ids.join(",");
  useEffect(() => {
    if (!idKey) return;
    let live = true;
    void Promise.all(idKey.split(",").map((id) => adminApi<{ id: string; name: LocalizedText }>(`/admin/products/${id}`).then((p) => [id, pickText(p.name, locale)] as const, () => [id, id] as const))).then((pairs) => live && setNames((n) => ({ ...n, ...Object.fromEntries(pairs) })));
    return () => {
      live = false;
    };
  }, [idKey, locale]);
  if (error && !all) return <ErrorBox error={error} retry={refresh} />;
  if (!all) return <Loading />;
  return (
    <>
      <PageHeader
        title={t("navGiftFinder")}
        subtitle={t("giftFinderIntro")}
        actions={
          <a className="btn btn-ghost btn-sm" href={`/${locale}/gift-finder`} target="_blank" rel="noopener">
            {t("tryIt")} ↗
          </a>
        }
      />
      <div className="max-w-3xl">
        <SettingCard k="giftFinder" value={all.giftFinder} title={t("giftFinderRules")}>
          {(d, patch) => {
            const setW = (k: (typeof WEIGHTS)[number], v: number) => patch({ weights: { ...d.weights, [k]: v } });
            const total = WEIGHTS.reduce((s, k) => s + d.weights[k], 0) || 1;
            return (
              <div className="space-y-6">
                <fieldset>
                  <legend className="mb-1 font-semibold">{t("whatMatters")}</legend>
                  <p className="mb-3 text-sm text-muted">{t("whatMattersHint")}</p>
                  <div className="space-y-3">
                    {WEIGHTS.map((k) => (
                      <div key={k} className="grid grid-cols-[9rem_1fr_3.5rem] items-center gap-3">
                        <label htmlFor={`w-${k}`} className="text-sm font-semibold">
                          {t(`gw_${k}` as AdminKey)}
                        </label>
                        <input id={`w-${k}`} type="range" min={0} max={10} step={0.5} value={d.weights[k]} onChange={(e) => setW(k, Number(e.target.value))} className="w-full accent-[var(--color-primary)]" aria-valuetext={`${d.weights[k]} (${Math.round((d.weights[k] / total) * 100)}%)`} />
                        <span className="num text-end text-sm">{Math.round((d.weights[k] / total) * 100)}%</span>
                      </div>
                    ))}
                  </div>
                </fieldset>
                <div className="grid gap-3 sm:grid-cols-2">
                  <NumberField label={t("maxResults")} value={d.maxResults} onChange={(v) => patch({ maxResults: v ?? 6 })} min={1} max={24} />
                  <div className="self-end">
                    <Toggle label={t("hideOutOfStock")} checked={d.hideOutOfStock} onChange={(hideOutOfStock) => patch({ hideOutOfStock })} />
                  </div>
                </div>
                <fieldset>
                  <legend className="mb-1 font-semibold">{t("boostCategories")}</legend>
                  <p className="mb-3 text-sm text-muted">{t("boostHint")}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(cats.data ?? []).map((c) => (
                      <label key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm">
                        <span className="font-semibold">{pickText(c.name, locale)}</span>
                        <select className="input !min-h-9 !w-24 !py-1" value={d.boostCategories[c.id] ?? 0} onChange={(e) => patch({ boostCategories: clean({ ...d.boostCategories, [c.id]: Number(e.target.value) }) })}>
                          {[-5, -3, -1, 0, 1, 3, 5].map((n) => (
                            <option key={n} value={n}>
                              {n > 0 ? `+${n}` : n}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="mb-1 font-semibold">{t("boostProducts")}</legend>
                  <ul className="mb-2 space-y-2">
                    {Object.entries(d.boostProducts).map(([id, n]) => (
                      <li key={id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm">
                        <span className="min-w-0 truncate font-semibold">{names[id] ?? "…"}</span>
                        <span className="flex items-center gap-2">
                          <select className="input !min-h-9 !w-24 !py-1" aria-label={t("boostAmount")} value={n} onChange={(e) => patch({ boostProducts: { ...d.boostProducts, [id]: Number(e.target.value) } })}>
                            {[-5, -3, -1, 1, 3, 5, 10].map((x) => (
                              <option key={x} value={x}>
                                {x > 0 ? `+${x}` : x}
                              </option>
                            ))}
                          </select>
                          <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-2.5" aria-label={t("remove")} onClick={() => patch({ boostProducts: Object.fromEntries(Object.entries(d.boostProducts).filter(([k]) => k !== id)) })}>
                            ✕
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSearch("boost")}>
                    + {t("addToy")}
                  </button>
                </fieldset>
                <fieldset>
                  <legend className="mb-1 font-semibold">{t("neverSuggest")}</legend>
                  <ul className="mb-2 flex flex-wrap gap-2">
                    {d.excludeProducts.map((id) => (
                      <li key={id} className="chip !min-h-9 !text-sm">
                        {names[id] ?? "…"}
                        <button type="button" aria-label={t("remove")} onClick={() => patch({ excludeProducts: d.excludeProducts.filter((x) => x !== id) })}>
                          ✕
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSearch("exclude")}>
                    + {t("addToy")}
                  </button>
                </fieldset>
                <ProductSearch
                  open={search !== null}
                  onClose={() => setSearch(null)}
                  exclude={[...Object.keys(d.boostProducts), ...d.excludeProducts]}
                  onPick={(p) => {
                    setNames((n) => ({ ...n, [p.id]: p.name }));
                    if (search === "boost") patch({ boostProducts: { ...d.boostProducts, [p.id]: 3 } });
                    else patch({ excludeProducts: [...d.excludeProducts, p.id] });
                    setSearch(null);
                  }}
                />
              </div>
            );
          }}
        </SettingCard>
      </div>
    </>
  );
}

function clean(r: Record<string, number>) {
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== 0));
}

