"use client";

import { useRef, useState } from "react";
import { dateTime } from "@/lib/format";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import type { AdminKey } from "../i18n";
import { Badge, Card, Empty, errorText, Loaded, PageHeader, useData, useSubmit } from "../ui";

interface Preview {
  id: string;
  status: string;
  summary: Record<string, number>;
  errors: { row: number; message: string }[];
  sample: unknown[];
}
interface Job {
  id: string;
  kind: string;
  fileName: string;
  status: string;
  summary: Record<string, number>;
  createdAt: string;
  appliedAt: string | null;
}

const EXPORTS = [
  { kind: "products", perm: "catalog.view" },
  { kind: "stock", perm: "inventory.view" },
  { kind: "orders", perm: "orders.view" },
  { kind: "customers", perm: "customers.export" },
] as const;

export function DataScreen() {
  const { t, can, locale } = useAdmin();
  const jobs = useData<Job[]>(can("data.import") ? "/admin/imports" : null);
  const [kind, setKind] = useState<"products" | "stock">("stock");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { busy, run } = useSubmit();

  async function upload(f: File) {
    setUploading(true);
    setUploadError(null);
    setPreview(null);
    const form = new FormData();
    form.append("file", f);
    try {
      setPreview(await adminApi<Preview>(`/admin/import/${kind}`, { method: "POST", form }));
    } catch (err) {
      setUploadError(errorText(t, err, "errBadFile"));
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  }
  async function apply() {
    if (!preview) return;
    const ok = await run(() => adminApi(`/admin/import/${preview.id}/apply`, { method: "POST" }), "importDone");
    if (ok !== undefined) {
      setPreview(null);
      void jobs.reload();
    }
  }

  return (
    <>
      <PageHeader title={t("navData")} subtitle={t("dataIntro")} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title={t("downloadData")}>
          <ul className="divide-y divide-line">
            {EXPORTS.filter((e) => can("data.export") && can(e.perm)).map((e) => (
              <li key={e.kind} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="block font-semibold">{t(`export_${e.kind}` as AdminKey)}</span>
                  <span className="block text-sm text-muted">{t(`export_${e.kind}_hint` as AdminKey)}</span>
                </span>
                <span className="flex gap-2">
                  <a className="btn btn-ghost btn-sm !min-h-9" href={`/api/v1/admin/export/${e.kind}?format=xlsx&locale=${locale}`}>
                    Excel
                  </a>
                  <a className="btn btn-ghost btn-sm !min-h-9" href={`/api/v1/admin/export/${e.kind}?locale=${locale}`}>
                    CSV
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        {can("data.import") && (
          <Card title={t("uploadData")}>
            <ol className="space-y-4">
              <li>
                <p className="mb-2 font-semibold">1. {t("importWhat")}</p>
                <div className="flex flex-wrap gap-2" role="radiogroup">
                  {(["stock", "products"] as const).map((k) => (
                    <label key={k} className={`chip ${kind === k ? "!bg-primary !text-primary-ink" : ""}`}>
                      <input type="radio" name="import-kind" className="sr-only" checked={kind === k} onChange={() => (setKind(k), setPreview(null))} />
                      {t(`import_${k}` as AdminKey)}
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-sm text-muted">
                  {t(`import_${kind}_hint` as AdminKey)}{" "}
                  <a className="font-semibold text-primary underline" href={kind === "products" ? "/api/v1/admin/export/template?format=xlsx" : "/api/v1/admin/export/stock?format=xlsx"}>
                    {kind === "products" ? t("downloadTemplate") : t("downloadStockSheet")}
                  </a>
                </p>
              </li>
              <li>
                <p className="mb-2 font-semibold">2. {t("chooseFile")}</p>
                <input ref={file} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="block w-full text-sm file:me-3 file:rounded-full file:border-0 file:bg-surface-2 file:px-4 file:py-2 file:font-semibold" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} disabled={uploading} />
                {uploading && <p className="mt-2 text-sm text-muted">{t("checkingFile")}</p>}
                {uploadError && (
                  <p className="mt-2 text-sm font-semibold text-accent" role="alert">
                    {uploadError}
                  </p>
                )}
              </li>
              {preview && (
                <li>
                  <p className="mb-2 font-semibold">3. {t("checkAndApply")}</p>
                  <div className="rounded-xl bg-surface-2 p-4">
                    <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                      {Object.entries(preview.summary).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-muted">{t(`sum_${k}` as AdminKey) || k}</dt>
                          <dd className="num text-lg font-bold">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    {preview.errors.length > 0 ? (
                      <div className="mt-3">
                        <p className="font-semibold text-accent">{t("importErrors", { n: preview.errors.length })}</p>
                        <ul className="mt-1 max-h-48 space-y-1 overflow-auto text-sm">
                          {preview.errors.map((e, i) => (
                            <li key={i}>
                              <span className="num font-semibold">
                                {t("row")} {e.row}:
                              </span>{" "}
                              {e.message}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm font-semibold text-[#15803d]">✓ {t("importNoErrors")}</p>
                    )}
                  </div>
                  <div className="mt-3 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(null)}>
                      {t("cancel")}
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy || preview.errors.length > 0} onClick={apply}>
                      {t("applyImport")}
                    </button>
                  </div>
                </li>
              )}
            </ol>
          </Card>
        )}
      </div>

      {can("data.import") && (
        <Card title={t("recentImports")} className="mt-6">
          <Loaded q={jobs}>
            {(list) =>
              list.length === 0 ? (
                <Empty />
              ) : (
                <table className="atable">
                  <tbody>
                    {list.map((j) => (
                      <tr key={j.id}>
                        <td className="font-semibold">{j.fileName}</td>
                        <td>{t(`import_${j.kind}` as AdminKey)}</td>
                        <td>
                          <Badge tone={j.status === "APPLIED" ? "good" : j.status === "FAILED" || j.status === "HAS_ERRORS" ? "bad" : "neutral"}>{t(`job_${j.status}` as AdminKey) || j.status}</Badge>
                        </td>
                        <td className="text-sm text-muted">{dateTime(j.appliedAt ?? j.createdAt, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            }
          </Loaded>
        </Card>
      )}
    </>
  );
}
