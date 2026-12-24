"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { LOCALES, type Locale, type LocalizedText } from "@toyverse/shared";
import { adminApi, ApiError, fromMinor, toMinor } from "./api";
import { useAdmin } from "./context";
import type { AdminKey, AT } from "./i18n";

/** Load one admin path; reload() after a change. A null path waits. */
export function useData<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const n = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const d = await adminApi<T>(path);
      if (n === seq.current) setData(d);
    } catch (err) {
      if (n === seq.current) setError(err);
    } finally {
      if (n === seq.current) setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    void load();
  }, [load]);
  return { data, error, loading, reload: load, setData };
}

const CODE_TEXT: Record<string, AdminKey> = {
  slug_taken: "errSlugTaken",
  duplicate_sku: "errDuplicateSku",
  one_default: "errOneDefault",
  bad_barcode: "errBadBarcode",
  bad_model: "errBadModel",
  forbidden: "noPermission",
  not_empty: "errNotEmpty",
  bundle_price: "errBundlePrice",
  bad_items: "errBadItems",
  invalid_input: "checkFields",
  rate_limited: "errRateLimited",
  upload_failed: "errUploadTooBig",
  too_large: "errUploadTooBig",
  file_type: "errBadFile",
  not_glb: "errNotGlb",
  wrong_password: "confirmWrong",
  confirm_password: "errConfirmNeeded",
  bad_parent: "errBadParent",
};

/** A sentence for the person, in their language when the API's answer code is known. */
export function errorText(t: AT, err: unknown, fallback: AdminKey = "saveFailed"): string {
  if (err instanceof ApiError) {
    const key = CODE_TEXT[err.code];
    if (key) return t(key);
    if (err.status >= 500 || err.status === 0) return t(fallback);
    return err.message || t(fallback);
  }
  return t(fallback);
}

export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {back && (
          <a href={back.href} className="mb-1 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
            <span aria-hidden className="rtl:rotate-180">
              ←
            </span>
            {back.label}
          </a>
        )}
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Loading({ label }: { label?: string }) {
  const { t } = useAdmin();
  return (
    <p className="flex items-center gap-3 py-10 text-muted" role="status">
      <span className="size-5 animate-spin rounded-full border-2 border-line border-t-primary" aria-hidden />
      {label ?? t("loading")}
    </p>
  );
}

export function ErrorBox({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = useAdmin();
  const denied = error instanceof ApiError && error.status === 403;
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 p-5" role="alert">
      <p className="font-semibold">{denied ? t("noPermission") : errorText(t, error, "loadFailed")}</p>
      {retry && !denied && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={retry}>
          {t("retry")}
        </button>
      )}
    </div>
  );
}

/** The state of one screen's load: spinner, error with retry, or the content. */
export function Loaded<T>({ q, children }: { q: { data: T | null; error: unknown; loading: boolean; reload: () => void }; children: (data: T) => ReactNode }) {
  if (q.error && !q.data) return <ErrorBox error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  return <>{children(q.data)}</>;
}

export function Card({ title, actions, children, className = "" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, error, children, className = "" }: { label: ReactNode; hint?: ReactNode; error?: string; children: (ids: { id: string; describedBy?: string; invalid?: true }) => ReactNode; className?: string }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children({ id, describedBy, invalid: error ? true : undefined })}
      {hint && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="text-xs font-semibold text-accent">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, value, onChange, hint, error, type = "text", dir, placeholder, required, maxLength, className, inputMode, autoComplete, list }: { label: ReactNode; value: string; onChange: (v: string) => void; hint?: ReactNode; error?: string; type?: string; dir?: "ltr" | "rtl" | "auto"; placeholder?: string; required?: boolean; maxLength?: number; className?: string; inputMode?: "text" | "numeric" | "decimal" | "email" | "tel" | "url"; autoComplete?: string; list?: string }) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(f) => <input id={f.id} className="input" type={type} value={value} dir={dir} placeholder={placeholder} required={required} maxLength={maxLength} inputMode={inputMode} autoComplete={autoComplete} list={list} aria-describedby={f.describedBy} aria-invalid={f.invalid} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

export function NumberField({ label, value, onChange, hint, error, min, max, step = 1, className, suffix }: { label: ReactNode; value: number | null; onChange: (v: number | null) => void; hint?: ReactNode; error?: string; min?: number; max?: number; step?: number; className?: string; suffix?: string }) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(f) => (
        <div className="relative">
          <input
            id={f.id}
            className={`input num ${suffix ? "pe-12" : ""}`}
            type="number"
            inputMode={step < 1 ? "decimal" : "numeric"}
            min={min}
            max={max}
            step={step}
            value={value ?? ""}
            aria-describedby={f.describedBy}
            aria-invalid={f.invalid}
            onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
          />
          {suffix && <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-sm text-muted">{suffix}</span>}
        </div>
      )}
    </Field>
  );
}

/** Shekels typed with or without agorot; kept as agorot. */
export function MoneyField({ label, value, onChange, hint, error, className, required }: { label: ReactNode; value: number | null; onChange: (v: number | null) => void; hint?: ReactNode; error?: string; className?: string; required?: boolean }) {
  const [text, setText] = useState(fromMinor(value));
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      last.current = value;
      setText(fromMinor(value));
    }
  }, [value]);
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(f) => (
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 start-4 flex items-center text-muted" aria-hidden>
            ₪
          </span>
          <input
            id={f.id}
            className="input num ps-9"
            inputMode="decimal"
            value={text}
            required={required}
            aria-describedby={f.describedBy}
            aria-invalid={f.invalid}
            onChange={(e) => {
              setText(e.target.value);
              const m = toMinor(e.target.value);
              last.current = m;
              onChange(m);
            }}
          />
        </div>
      )}
    </Field>
  );
}

export function SelectField<V extends string>({ label, value, onChange, options, hint, error, className }: { label: ReactNode; value: V; onChange: (v: V) => void; options: { value: V; label: string }[]; hint?: ReactNode; error?: string; className?: string }) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(f) => (
        <select id={f.id} className="input" value={value} aria-describedby={f.describedBy} aria-invalid={f.invalid} onChange={(e) => onChange(e.target.value as V)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Toggle({ label, checked, onChange, hint, disabled }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; hint?: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="min-w-0">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {hint && (
          <p id={`${id}-h`} className="text-sm text-muted">
            {hint}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={hint ? `${id}-h` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-primary" : "bg-line"}`}
      >
        <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${checked ? "start-6" : "start-1"}`} aria-hidden />
      </button>
    </div>
  );
}

/** Choose several of a list (interests, skills…). */
export function ChipPicker<V extends string>({ legend, options, value, onChange }: { legend: ReactNode; options: { value: V; label: string }[]; value: V[]; onChange: (v: V[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="chip !min-h-9 !text-sm">
            <input type="checkbox" className="sr-only" checked={value.includes(o.value)} onChange={(e) => onChange(e.target.checked ? [...value, o.value] : value.filter((x) => x !== o.value))} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const LANG_KEY: Record<Locale, AdminKey> = { ar: "langAr", he: "langHe", en: "langEn" };

/** One text in the shop's three languages, one tab per language (a dot marks the empty ones). */
export function LangText({ label, value, onChange, multiline, rows = 4, required, maxLength, hint, error }: { label: ReactNode; value: LocalizedText | null | undefined; onChange: (v: LocalizedText) => void; multiline?: boolean; rows?: number; required?: boolean; maxLength?: number; hint?: ReactNode; error?: string }) {
  const { t, locale } = useAdmin();
  const [lang, setLang] = useState<Locale>(locale);
  const id = useId();
  const v = value ?? {};
  const filled = LOCALES.filter((l) => v[l]?.trim());
  return (
    <div className="field">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={`${id}-${lang}`} className="text-sm font-semibold">
          {label}
        </label>
        <div role="tablist" aria-label={typeof label === "string" ? label : undefined} className="flex gap-1 rounded-full bg-surface-2 p-0.5">
          {LOCALES.map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={lang === l}
              aria-controls={`${id}-${l}`}
              onClick={() => setLang(l)}
              className={`relative rounded-full px-3 py-1 text-xs font-bold ${lang === l ? "bg-surface shadow-sm" : "text-muted"}`}
            >
              {t(LANG_KEY[l])}
              {!v[l]?.trim() && (required || filled.length > 0) && <span className="absolute -top-0.5 end-0.5 size-1.5 rounded-full bg-accent" aria-hidden />}
            </button>
          ))}
        </div>
      </div>
      {LOCALES.map((l) => {
        const props = {
          id: `${id}-${l}`,
          className: "input",
          dir: l === "en" ? ("ltr" as const) : ("rtl" as const),
          lang: l,
          hidden: lang !== l,
          value: v[l] ?? "",
          maxLength,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": `${id}-note`,
          onChange: (e: { target: { value: string } }) => onChange({ ...v, [l]: e.target.value }),
        };
        return multiline ? <textarea key={l} rows={rows} {...props} /> : <input key={l} {...props} />;
      })}
      <p id={`${id}-note`} className="text-xs text-muted">
        {error ? <span className="font-semibold text-accent">{error} </span> : null}
        {!v[lang]?.trim() && filled.length > 0 ? t("missingLang", { lang: t(LANG_KEY[lang]) }) : hint}
      </p>
    </div>
  );
}

/** Drop empty languages before saving; null when nothing is written. */
export function cleanText(v: LocalizedText | null | undefined): LocalizedText | null {
  if (!v) return null;
  const out: LocalizedText = {};
  for (const l of LOCALES) if (v[l]?.trim()) out[l] = v[l]!.trim();
  return Object.keys(out).length ? out : null;
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const { t } = useAdmin();
  if (pages <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-center gap-3" aria-label={t("pageOf", { n: page, of: pages })}>
      <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t("prevPage")}>
        <span aria-hidden className="rtl:rotate-180">
          ←
        </span>
      </button>
      <span className="text-sm text-muted">{t("pageOf", { n: page, of: pages })}</span>
      <button type="button" className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t("nextPage")}>
        <span aria-hidden className="rtl:rotate-180">
          →
        </span>
      </button>
    </nav>
  );
}

type Tone = "neutral" | "good" | "warn" | "bad" | "info";
const TONES: Record<Tone, string> = {
  neutral: "bg-surface-2 text-ink",
  good: "bg-[#dcf5e3] text-[#14532d]",
  warn: "bg-[#fff1c7] text-[#713f12]",
  bad: "bg-[#fde0e0] text-[#8a1c1c]",
  info: "bg-[#e3e8ff] text-[#2b2f8f]",
};
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge ${TONES[tone]}`}>{children}</span>;
}

export const ORDER_TONE: Record<string, Tone> = {
  PENDING_PAYMENT: "warn",
  CONFIRMED: "info",
  PREPARING: "info",
  READY_FOR_PICKUP: "good",
  OUT_FOR_DELIVERY: "good",
  COMPLETED: "neutral",
  CANCELLED: "bad",
  REFUNDED: "bad",
};

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const { t } = useAdmin();
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={id} className={`m-auto max-h-[calc(100svh-2rem)] rounded-toy bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/50 ${wide ? "w-[min(52rem,calc(100vw-2rem))]" : "w-[min(32rem,calc(100vw-2rem))]"}`}>
      {open && (
        <div className="p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 id={id} className="text-xl font-bold">
              {title}
            </h2>
            <button type="button" className="btn btn-ghost btn-sm !min-h-9 !px-3" onClick={onClose} aria-label={t("close")}>
              ✕
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

/** Stays at the bottom while a form has changes; warns before leaving the page with them. */
export function SaveBar({ dirty, busy, onSave, onReset, extra }: { dirty: boolean; busy: boolean; onSave: () => void; onReset?: () => void; extra?: ReactNode }) {
  const { t } = useAdmin();
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {dirty && <p className="me-auto text-sm font-semibold text-muted">{t("unsaved")}</p>}
        {extra}
        {onReset && dirty && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReset} disabled={busy}>
            {t("cancel")}
          </button>
        )}
        <button type="button" className="btn btn-primary btn-sm" onClick={onSave} disabled={busy || !dirty}>
          {busy ? t("saving") : t("save")}
        </button>
      </div>
    </div>
  );
}

/** A form's working copy: edit it, see whether it changed, and save it. */
export function useDraft<T>(initial: T | null) {
  const [draft, setDraft] = useState<T | null>(initial);
  const [base, setBase] = useState<string>(JSON.stringify(initial));
  useEffect(() => {
    setDraft(initial);
    setBase(JSON.stringify(initial));
  }, [initial]);
  const dirty = draft !== null && JSON.stringify(draft) !== base;
  const patch = useCallback((p: Partial<T>) => setDraft((d) => (d ? { ...d, ...p } : d)), []);
  return { draft, setDraft, patch, dirty, markSaved: () => setBase(JSON.stringify(draft)), reset: () => setDraft(JSON.parse(base) as T) };
}

export function Empty({ children }: { children?: ReactNode }) {
  const { t } = useAdmin();
  return <p className="rounded-toy border-2 border-dashed border-line px-5 py-10 text-center text-muted">{children ?? t("nothingYet")}</p>;
}

/** Sends one change, shows "Saved" or the reason it failed, and returns whether it worked. */
export function useSubmit() {
  const { t, notify } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const run = useCallback(
    async <R,>(fn: () => Promise<R>, ok: AdminKey | null = "saved"): Promise<R | undefined> => {
      setBusy(true);
      setErrors({});
      try {
        const r = await fn();
        if (ok) notify(t(ok));
        return r;
      } catch (err) {
        if (err instanceof ApiError && err.details) {
          const map: Record<string, string> = {};
          for (const d of err.details) {
            const parts = d.path.split(".");
            for (let i = 1; i <= parts.length; i++) map[parts.slice(0, i).join(".")] ??= d.message;
          }
          setErrors(map);
        }
        notify(errorText(t, err), "error");
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [t, notify],
  );
  return { busy, errors, run, setErrors };
}
