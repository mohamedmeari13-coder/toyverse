"use client";

import { useState } from "react";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import { Badge, Card, PageHeader, TextField, useSubmit } from "../ui";

/** Groups a TOTP secret in fours so it can be typed into an authenticator app by hand. */
const grouped = (s: string) => s.replace(/(.{4})/g, "$1 ").trim();

export function Account() {
  const { t, staff, refreshMe } = useAdmin();
  const [pw, setPw] = useState({ current: "", next: "", again: "" });
  const [setup, setSetup] = useState<{ secret: string; url: string } | null>(null);
  const [code, setCode] = useState("");
  const [offCode, setOffCode] = useState("");
  const pass = useSubmit();
  const two = useSubmit();
  const mismatch = pw.again.length > 0 && pw.next !== pw.again;

  async function changePassword() {
    const ok = await pass.run(() => adminApi("/admin/auth/password", { method: "POST", body: { current: pw.current, password: pw.next } }), "passwordChanged");
    if (ok !== undefined) setPw({ current: "", next: "", again: "" });
  }
  async function startTwoStep() {
    const r = await two.run(() => adminApi<{ secret: string; url: string }>("/admin/auth/totp/setup", { method: "POST" }), null);
    if (r) setSetup(r);
  }
  async function finishTwoStep() {
    const ok = await two.run(() => adminApi("/admin/auth/totp/enable", { method: "POST", body: { code } }), "twoStepOn");
    if (ok !== undefined) {
      setSetup(null);
      setCode("");
      await refreshMe();
    }
  }
  async function stopTwoStep() {
    const ok = await two.run(() => adminApi("/admin/auth/totp/disable", { method: "POST", body: { code: offCode } }), "twoStepOff");
    if (ok !== undefined) {
      setOffCode("");
      await refreshMe();
    }
  }

  return (
    <>
      <PageHeader title={t("myAccount")} subtitle={staff ? `${staff.name} · ${staff.email}` : undefined} />
      <div className="grid max-w-5xl gap-6 lg:grid-cols-2">
        <Card title={t("changePassword")}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!mismatch) void changePassword();
            }}
          >
            <TextField label={t("currentPassword")} type="password" autoComplete="current-password" value={pw.current} onChange={(current) => setPw({ ...pw, current })} required error={pass.errors.current} />
            <TextField label={t("newPassword")} type="password" autoComplete="new-password" value={pw.next} onChange={(next) => setPw({ ...pw, next })} required hint={t("passwordRule")} error={pass.errors.password} />
            <TextField label={t("newPasswordAgain")} type="password" autoComplete="new-password" value={pw.again} onChange={(again) => setPw({ ...pw, again })} required error={mismatch ? t("passwordsDiffer") : undefined} />
            <p className="text-sm text-muted">{t("passwordSignsOut")}</p>
            <button className="btn btn-primary btn-sm" disabled={pass.busy || mismatch || !pw.current || pw.next.length < 10}>
              {t("changePassword")}
            </button>
          </form>
        </Card>

        <Card title={t("twoStep")}>
          <p className="mb-3 flex items-center gap-2">{staff?.totpEnabled ? <Badge tone="good">✓ {t("on")}</Badge> : <Badge tone="warn">{t("off")}</Badge>}</p>
          <p className="mb-4 text-sm text-muted">{t("twoStepHint")}</p>
          {staff?.totpEnabled ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void stopTwoStep();
              }}
            >
              <TextField label={t("codeFromApp")} value={offCode} onChange={(v) => setOffCode(v.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" dir="ltr" required />
              <button className="btn btn-ghost btn-sm" disabled={two.busy || offCode.length !== 6}>
                {t("turnOffTwoStep")}
              </button>
            </form>
          ) : setup ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void finishTwoStep();
              }}
            >
              <ol className="list-decimal space-y-2 ps-5 text-sm">
                <li>{t("twoStepStep1")}</li>
                <li>
                  {t("twoStepStep2")}
                  <span className="num mt-1 block select-all rounded-lg bg-surface-2 p-2 text-base font-bold tracking-wider" dir="ltr">
                    {grouped(setup.secret)}
                  </span>
                  <a className="mt-1 inline-block font-semibold text-primary underline" href={setup.url}>
                    {t("openInApp")}
                  </a>
                </li>
                <li>{t("twoStepStep3")}</li>
              </ol>
              <TextField label={t("codeFromApp")} value={code} onChange={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" dir="ltr" required />
              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSetup(null)}>
                  {t("cancel")}
                </button>
                <button className="btn btn-primary btn-sm" disabled={two.busy || code.length !== 6}>
                  {t("turnOnTwoStep")}
                </button>
              </div>
            </form>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={startTwoStep} disabled={two.busy}>
              {t("setUpTwoStep")}
            </button>
          )}
        </Card>
      </div>
    </>
  );
}
