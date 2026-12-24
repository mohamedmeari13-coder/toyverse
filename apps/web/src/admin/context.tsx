"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Locale, Permission } from "@toyverse/shared";
import { adminApi, ApiError, setAdminHooks } from "./api";
import { at, type AT } from "./i18n";

export interface StaffMe {
  id: string;
  employeeId: string;
  email: string;
  name: string;
  locale: string;
  role: string;
  permissions: Permission[];
  totpEnabled: boolean;
  elevatedUntil: string | null;
}

type Notice = { id: number; text: string; kind: "ok" | "error" };

interface Admin {
  locale: Locale;
  t: AT;
  staff: StaffMe | null;
  /** True once the first "who is signed in" answer has come back. */
  known: boolean;
  /** Every one of these permissions. */
  can: (...perms: Permission[]) => boolean;
  /** At least one of these permissions. */
  canAny: (...perms: Permission[]) => boolean;
  refreshMe: () => Promise<StaffMe | null>;
  notify: (text: string, kind?: "ok" | "error") => void;
  setLocale: (l: Locale) => void;
}

const Ctx = createContext<Admin | null>(null);

export function AdminProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [staff, setStaff] = useState<StaffMe | null>(null);
  const [known, setKnown] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [asking, setAsking] = useState(false);
  const answer = useRef<((ok: boolean) => void) | null>(null);
  const t = useCallback<AT>((key, vars) => at(locale, key, vars), [locale]);

  const refreshMe = useCallback(async () => {
    try {
      const me = await adminApi<{ staff: StaffMe | null }>("/admin/auth/me");
      setStaff(me.staff);
      return me.staff;
    } catch {
      setStaff(null);
      return null;
    } finally {
      setKnown(true);
    }
  }, []);

  useEffect(() => {
    setAdminHooks({
      locale: () => locale,
      signedOut: () => {
        setStaff(null);
        if (!location.pathname.startsWith("/admin/login")) router.replace(`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      },
      confirmPassword: () =>
        new Promise<boolean>((resolve) => {
          answer.current = resolve;
          setAsking(true);
        }),
    });
  }, [locale, router]);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const notify = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setNotices((n) => [...n.slice(-3), { id, text, kind }]);
    setTimeout(() => setNotices((n) => n.filter((x) => x.id !== id)), kind === "error" ? 7000 : 3500);
  }, []);

  const setLocale = useCallback(
    (l: Locale) => {
      document.cookie = `tv_admin_locale=${l}; path=/admin; max-age=31536000; samesite=lax`;
      router.refresh();
    },
    [router],
  );

  const value = useMemo<Admin>(
    () => ({ locale, t, staff, known, can: (...perms) => Boolean(staff) && perms.every((p) => staff!.permissions.includes(p)), canAny: (...perms) => Boolean(staff) && perms.some((p) => staff!.permissions.includes(p)), refreshMe, notify, setLocale }),
    [locale, t, staff, known, refreshMe, notify, setLocale],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[80] flex flex-col items-center gap-2 px-4" aria-live="polite" role="status">
        {notices.map((n) => (
          <p key={n.id} className={`pointer-events-auto rounded-full px-5 py-2.5 text-sm font-semibold shadow-lg ${n.kind === "error" ? "bg-accent text-accent-ink" : "bg-ink text-bg"}`}>
            {n.text}
          </p>
        ))}
      </div>
      {asking && (
        <ConfirmPassword
          t={t}
          key={path}
          onDone={(ok) => {
            setAsking(false);
            answer.current?.(ok);
            answer.current = null;
          }}
        />
      )}
    </Ctx.Provider>
  );
}

function ConfirmPassword({ t, onDone }: { t: AT; onDone: (confirmed: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-toy bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/50" onCancel={() => onDone(false)} aria-labelledby="confirm-title">
      <form
        className="space-y-4 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          const password = String(new FormData(e.currentTarget).get("password") ?? "");
          if (!password) return;
          setBusy(true);
          setError("");
          // Checked here first so a wrong password is said here, not as the screen's error.
          try {
            await adminApi("/admin/auth/confirm", { method: "POST", body: { password } });
            onDone(true);
          } catch (err) {
            setError(err instanceof ApiError && err.code === "wrong_password" ? t("confirmWrong") : t("saveFailed"));
            setBusy(false);
          }
        }}
      >
        <h2 id="confirm-title" className="text-xl font-bold">
          {t("confirmTitle")}
        </h2>
        <p className="text-sm text-muted">{t("confirmText")}</p>
        <label className="field">
          <span>{t("password")}</span>
          <input className="input" type="password" name="password" autoComplete="current-password" required autoFocus aria-invalid={error ? true : undefined} aria-describedby={error ? "confirm-error" : undefined} />
        </label>
        {error && (
          <p id="confirm-error" className="text-sm font-semibold text-accent" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDone(false)}>
            {t("cancel")}
          </button>
          <button className="btn btn-primary btn-sm" disabled={busy}>
            {t("confirmGo")}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function useAdmin(): Admin {
  const a = useContext(Ctx);
  if (!a) throw new Error("useAdmin outside AdminProvider");
  return a;
}
