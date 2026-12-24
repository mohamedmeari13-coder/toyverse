"use client";

import { useState } from "react";
import { pickText, type LocalizedText } from "@toyverse/shared";
import { dateTime } from "@/lib/format";
import { useAdmin } from "../context";
import type { AdminKey } from "../i18n";
import { useQueryState } from "../toys";
import { Badge, Card, Empty, ErrorBox, Loaded, Loading, PageHeader, Pager, useData } from "../ui";

interface AuditRow {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  summary: string | null;
  actor: string | null;
  ip: string | null;
  createdAt: string;
}

const ENTITIES = ["Product", "Order", "Category", "Bundle", "Coupon", "GiftCard", "Setting", "Employee", "Role", "Customer", "ImportJob", "Media"] as const;

export function Audit() {
  const { t, locale } = useAdmin();
  const qs = useQueryState();
  const q = useData<{ total: number; rows: AuditRow[] }>(`/admin/audit?${qs.query}`);
  const page = Number(qs.get("page")) || 1;
  return (
    <>
      <PageHeader title={t("navAudit")} subtitle={t("auditIntro")} />
      <div className="mb-4 flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!qs.get("entity")} className={`chip !min-h-9 !text-sm ${!qs.get("entity") ? "!bg-primary !text-primary-ink" : ""}`} onClick={() => qs.set({ entity: null })}>
          {t("all")}
        </button>
        {ENTITIES.map((e) => (
          <button key={e} type="button" aria-pressed={qs.get("entity") === e} className={`chip !min-h-9 !text-sm ${qs.get("entity") === e ? "!bg-primary !text-primary-ink" : ""}`} onClick={() => qs.set({ entity: e })}>
            {t(`ent_${e}` as AdminKey) || e}
          </button>
        ))}
      </div>
      {q.error && !q.data ? (
        <ErrorBox error={q.error} retry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : q.data.rows.length === 0 ? (
        <Empty />
      ) : (
        <div className={`card overflow-x-auto transition-opacity ${q.loading ? "opacity-60" : ""}`}>
          <table className="atable">
            <thead>
              <tr>
                <th scope="col">{t("when")}</th>
                <th scope="col">{t("who")}</th>
                <th scope="col">{t("what")}</th>
                <th scope="col">{t("details")}</th>
              </tr>
            </thead>
            <tbody>
              {q.data.rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-sm text-muted">{dateTime(r.createdAt, locale)}</td>
                  <td className="text-sm font-semibold">{r.actor ?? t("system")}</td>
                  <td>
                    <span className="num text-sm" dir="ltr">
                      {r.action}
                    </span>
                  </td>
                  <td className="max-w-md truncate text-sm text-muted" title={r.summary ?? undefined} dir="auto">
                    {r.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {q.data && <Pager page={page} pages={Math.max(1, Math.ceil(q.data.total / 50))} onPage={(p) => qs.set({ page: p })} />}
    </>
  );
}

interface SystemData {
  payments: { environment: string; providers: { code: string; label: LocalizedText; configured: boolean; enabled: boolean; refundsByApi: boolean }[] };
  messages: { email: boolean; sms: boolean; whatsapp: boolean; outbox: { status: string; channel: string; count: number }[] };
  storage: string;
  jobs: string;
  realtime: string;
  paymentEventErrors: number;
  sandboxWarning: boolean;
  keyFingerprint: string;
}
interface OutboxRow {
  id: string;
  channel: string;
  to: string;
  template: string;
  status: string;
  subject: string | null;
  error: string | null;
  attempts: number;
  createdAt: string;
  sentAt: string | null;
}

export function SystemScreen() {
  const { t, locale } = useAdmin();
  const q = useData<SystemData>("/admin/system");
  const [failedOnly, setFailedOnly] = useState(false);
  const outbox = useData<OutboxRow[]>(`/admin/outbox${failedOnly ? "?status=FAILED" : ""}`);
  const ready = (on: boolean) => (on ? <Badge tone="good">✓ {t("connected")}</Badge> : <Badge tone="warn">{t("notConnected")}</Badge>);
  return (
    <>
      <PageHeader title={t("navSystem")} subtitle={t("systemIntro")} />
      <Loaded q={q}>
        {(s) => (
          <div className="space-y-6">
            {s.sandboxWarning && (
              <p className="rounded-xl bg-[#fff1c7] p-4 font-semibold text-[#7a4b00]" role="status">
                ⚠ {t("sandboxWarning")}
              </p>
            )}
            <div className="grid gap-6 xl:grid-cols-2">
              <Card title={t("paymentCompanies")}>
                <p className="-mt-2 mb-3 text-sm text-muted">{t("paymentCompaniesHint", { env: s.payments.environment })}</p>
                <ul className="divide-y divide-line">
                  {s.payments.providers.map((p) => (
                    <li key={p.code} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="font-semibold">{pickText(p.label, locale)}</span>
                      <span className="flex gap-1">
                        {ready(p.configured)}
                        {p.configured && (p.enabled ? <Badge tone="info">{t("shownAtCheckout")}</Badge> : <Badge>{t("notShown")}</Badge>)}
                      </span>
                    </li>
                  ))}
                </ul>
                {s.paymentEventErrors > 0 && <p className="mt-3 text-sm font-semibold text-accent">{t("paymentEventErrors", { n: s.paymentEventErrors })}</p>}
              </Card>
              <Card title={t("messagesTitle")}>
                <ul className="divide-y divide-line">
                  <li className="flex items-center justify-between py-2.5">
                    <span className="font-semibold">{t("email")}</span>
                    {ready(s.messages.email)}
                  </li>
                  <li className="flex items-center justify-between py-2.5">
                    <span className="font-semibold">{t("textMessages")}</span>
                    {ready(s.messages.sms)}
                  </li>
                  <li className="flex items-center justify-between py-2.5">
                    <span className="font-semibold">WhatsApp</span>
                    {ready(s.messages.whatsapp)}
                  </li>
                </ul>
                <p className="mt-3 text-sm text-muted">{t("messagesHint")}</p>
              </Card>
            </div>
            <Card title={t("technical")}>
              <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-muted">{t("fileStorage")}</dt>
                  <dd className="num font-semibold">{s.storage}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("backgroundJobs")}</dt>
                  <dd className="num font-semibold">{s.jobs}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("liveUpdates")}</dt>
                  <dd className="num font-semibold">{s.realtime}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("keyFingerprint")}</dt>
                  <dd className="num font-semibold">{s.keyFingerprint}</dd>
                </div>
              </dl>
            </Card>
          </div>
        )}
      </Loaded>
      <Card
        title={t("sentMessages")}
        className="mt-6"
        actions={
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={failedOnly} onChange={(e) => setFailedOnly(e.target.checked)} />
            {t("failedOnly")}
          </label>
        }
      >
        <Loaded q={outbox}>
          {(rows) =>
            rows.length === 0 ? (
              <Empty />
            ) : (
              <div className="-mx-2 overflow-x-auto">
                <table className="atable">
                  <tbody>
                    {rows.map((m) => (
                      <tr key={m.id}>
                        <td className="whitespace-nowrap text-sm text-muted">{dateTime(m.createdAt, locale)}</td>
                        <td className="text-sm">{m.channel}</td>
                        <td className="num text-sm" dir="ltr">
                          {m.to}
                        </td>
                        <td className="text-sm">{m.subject ?? m.template}</td>
                        <td>
                          <Badge tone={m.status === "SENT" ? "good" : m.status === "FAILED" ? "bad" : "neutral"}>{m.status}</Badge>
                          {m.error && <span className="block max-w-xs truncate text-xs text-accent">{m.error}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        </Loaded>
      </Card>
    </>
  );
}
