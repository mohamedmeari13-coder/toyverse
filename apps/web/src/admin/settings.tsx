"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { SettingKey, SettingValue } from "@toyverse/shared";
import { adminApi } from "./api";
import { useAdmin } from "./context";
import { Card, useSubmit } from "./ui";

type All = { [K in SettingKey]: SettingValue<K> };
let shared: Promise<All> | null = null;

/** Every setting, loaded once and shared by the settings screens; refresh() after saving. */
export function useSettings() {
  const [all, setAll] = useState<All | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(async (fresh = false) => {
    if (fresh || !shared) shared = adminApi<All>("/admin/settings");
    try {
      setAll(await shared);
      setError(null);
    } catch (err) {
      shared = null;
      setError(err);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { all, error, refresh: () => load(true) };
}

/** Save one group of settings; returns the stored value (the API fills in defaults). */
export function useSaveSetting() {
  const { busy, errors, run } = useSubmit();
  const save = useCallback(
    async <K extends SettingKey>(key: K, value: SettingValue<K>) => {
      const r = await run(() => adminApi<SettingValue<K>>(`/admin/settings/${key}`, { method: "PUT", body: value }));
      if (r) shared = null;
      return r;
    },
    [run],
  );
  return { busy, errors, save };
}

/** A card that edits one settings group, with its own Save button. */
export function SettingCard<K extends SettingKey>({ k, value, title, intro, children, onSaved }: { k: K; value: SettingValue<K>; title: ReactNode; intro?: ReactNode; children: (d: SettingValue<K>, patch: (p: Partial<SettingValue<K>>) => void, errors: Record<string, string>) => ReactNode; onSaved?: (v: SettingValue<K>) => void }) {
  const { t } = useAdmin();
  const [draft, setDraft] = useState(value);
  const [base, setBase] = useState(JSON.stringify(value));
  const { busy, errors, save } = useSaveSetting();
  useEffect(() => {
    setDraft(value);
    setBase(JSON.stringify(value));
  }, [value]);
  const dirty = JSON.stringify(draft) !== base;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
  return (
    <Card title={title}>
      {intro && <p className="-mt-2 mb-4 text-sm text-muted">{intro}</p>}
      {children(draft, (p) => setDraft((d) => ({ ...d, ...p })), errors)}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        {dirty && <span className="me-auto text-sm font-semibold text-muted">{t("unsaved")}</span>}
        {dirty && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDraft(JSON.parse(base) as SettingValue<K>)} disabled={busy}>
            {t("cancel")}
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!dirty || busy}
          onClick={async () => {
            const r = await save(k, draft);
            if (r) {
              setDraft(r);
              setBase(JSON.stringify(r));
              onSaved?.(r);
            }
          }}
        >
          {busy ? t("saving") : t("save")}
        </button>
      </div>
    </Card>
  );
}
