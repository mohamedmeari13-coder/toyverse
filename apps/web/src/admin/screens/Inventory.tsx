"use client";

import { useState } from "react";
import Link from "next/link";
import { dateTime } from "@/lib/format";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import type { AdminKey } from "../i18n";
import { useQueryState } from "../toys";
import { Badge, Dialog, Empty, ErrorBox, Loading, PageHeader, Pager, useData, useSubmit } from "../ui";
import type { VariantRow } from "./Sets";

type Reason = "RECEIVED" | "ADJUSTED" | "DAMAGED" | "RETURNED" | "COUNTED";
type AnyReason = Reason | "SALE" | "CANCELLED" | "IMPORTED";
export const REASON_KEY: Record<AnyReason, AdminKey> = {
  RECEIVED: "rsReceived",
  ADJUSTED: "rsAdjusted",
  DAMAGED: "rsDamaged",
  RETURNED: "rsReturned",
  COUNTED: "rsCounted",
  SALE: "rsSale",
  CANCELLED: "rsCancelled",
  IMPORTED: "rsImported",
};
interface Movement {
  id: string;
  delta: number;
  balanceAfter: number;
  reason: AnyReason;
  note: string | null;
  actor: string | null;
  orderId: string | null;
  orderNumber: string | null;
  createdAt: string;
  variant: VariantRow | null;
}
type ScanLine = { code: string; quantity: number; variant: VariantRow | null };

export function Inventory() {
  const { t, locale, can } = useAdmin();
  const qs = useQueryState();
  const q = useData<{ total: number; pages: number; threshold: number; rows: VariantRow[] }>(`/admin/inventory?${qs.query}`);
  const [search, setSearch] = useState(qs.get("q"));
  const [adjusting, setAdjusting] = useState<VariantRow | null>(null);
  const [history, setHistory] = useState<VariantRow | null>(null);
  const [receiving, setReceiving] = useState(false);
  const [labels, setLabels] = useState<string[]>([]);
  const canAdjust = can("inventory.adjust");
  const rows = q.data?.rows ?? [];

  return (
    <>
      <PageHeader
        title={t("navInventory")}
        subtitle={q.data ? t("stockIntro", { n: q.data.threshold }) : undefined}
        actions={
          <>
            {labels.length > 0 && (
              <a className="btn btn-ghost btn-sm" href={`/api/v1/admin/labels?ids=${labels.join(",")}`} target="_blank" rel="noopener">
                🏷️ {t("printLabelsN", { n: labels.length })}
              </a>
            )}
            {canAdjust && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setReceiving(true)}>
                📦 {t("receiveDelivery")}
              </button>
            )}
          </>
        }
      />
      <form
        className="mb-4 flex flex-wrap items-end gap-3"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          qs.set({ q: search.trim() });
        }}
      >
        <label className="field min-w-[14rem] flex-1">
          <span>{t("search")}</span>
          <input className="input" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("productSearchHint")} />
        </label>
        <div className="flex gap-1 rounded-full bg-surface p-1 shadow-[inset_0_0_0_1.5px_var(--c-line)]" role="group" aria-label={t("filter")}>
          {[
            ["", "all"],
            ["low", "lowStock"],
            ["out", "soldOut"],
          ].map(([v, k]) => (
            <button key={v} type="button" aria-pressed={qs.get("filter") === v} onClick={() => qs.set({ filter: v })} className={`rounded-full px-3.5 py-2 text-sm font-semibold ${qs.get("filter") === v ? "bg-primary text-primary-ink" : "text-muted hover:text-ink"}`}>
              {t(k as AdminKey)}
            </button>
          ))}
        </div>
        <button className="btn btn-ghost">{t("search")}</button>
      </form>

      {q.error && !q.data ? (
        <ErrorBox error={q.error} retry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>{t("noStockRows")}</Empty>
      ) : (
        <div className={`card overflow-x-auto transition-opacity ${q.loading ? "opacity-60" : ""}`}>
          <table className="atable">
            <thead>
              <tr>
                <th scope="col" className="w-10">
                  <span className="sr-only">{t("labels")}</span>
                </th>
                <th scope="col">{t("product")}</th>
                <th scope="col">{t("sku")}</th>
                <th scope="col">{t("barcode")}</th>
                <th scope="col" className="text-end">
                  {t("stock")}
                </th>
                <th scope="col" className="text-end">
                  {t("actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => {
                const low = v.stock <= (v.lowStockAt ?? q.data!.threshold);
                return (
                  <tr key={v.variantId}>
                    <td>
                      <input type="checkbox" aria-label={`${t("labels")}: ${v.name} ${v.variant}`} checked={labels.includes(v.variantId)} onChange={(e) => setLabels((l) => (e.target.checked ? [...l, v.variantId] : l.filter((x) => x !== v.variantId)))} />
                    </td>
                    <td>
                      <Link href={`/admin/products/${v.productId}`} className="font-semibold hover:text-primary hover:underline">
                        {v.name}
                      </Link>
                      {v.variant && <span className="block text-xs text-muted">{v.variant}</span>}
                    </td>
                    <td className="num text-sm">{v.sku}</td>
                    <td className="num text-sm text-muted">{v.barcode ?? "—"}</td>
                    <td className="text-end">
                      <Badge tone={v.stock === 0 ? "bad" : low ? "warn" : "neutral"}>
                        <span className="num">{v.stock}</span>
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap text-end">
                      <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setHistory(v)}>
                        {t("history")}
                      </button>{" "}
                      {canAdjust && (
                        <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setAdjusting(v)}>
                          {t("adjustStock")}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {q.data && <Pager page={Number(qs.get("page")) || 1} pages={q.data.pages} onPage={(p) => qs.set({ page: p })} />}

      <AdjustDialog variant={adjusting} onClose={() => setAdjusting(null)} onDone={() => (setAdjusting(null), void q.reload())} />
      <ReceiveDialog open={receiving} onClose={() => setReceiving(false)} onDone={() => (setReceiving(false), void q.reload())} />
      <Dialog open={Boolean(history)} onClose={() => setHistory(null)} title={history ? `${t("history")}: ${history.name} ${history.variant}` : ""} wide>
        {history && <History variantId={history.variantId} locale={locale} />}
      </Dialog>
    </>
  );
}

function History({ variantId, locale }: { variantId: string; locale: Parameters<typeof dateTime>[1] }) {
  const { t } = useAdmin();
  const [page, setPage] = useState(1);
  const q = useData<{ total: number; pages: number; rows: Movement[] }>(`/admin/inventory/history?variantId=${variantId}&page=${page}`);
  if (!q.data) return <Loading />;
  if (!q.data.rows.length) return <Empty />;
  return (
    <>
      <div className="max-h-[60svh] overflow-auto">
        <table className="atable">
          <thead>
            <tr>
              <th scope="col">{t("date")}</th>
              <th scope="col">{t("reason")}</th>
              <th scope="col" className="text-end">
                {t("change")}
              </th>
              <th scope="col" className="text-end">
                {t("after")}
              </th>
              <th scope="col">{t("by")}</th>
            </tr>
          </thead>
          <tbody>
            {q.data.rows.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap text-sm">{dateTime(m.createdAt, locale)}</td>
                <td>
                  {t(REASON_KEY[m.reason])}
                  {m.orderNumber && (
                    <Link href={`/admin/orders/${m.orderId}`} className="num ms-1 text-sm text-primary underline">
                      {m.orderNumber}
                    </Link>
                  )}
                  {m.note && <span className="block text-xs text-muted">{m.note}</span>}
                </td>
                <td className={`num text-end font-semibold ${m.delta > 0 ? "text-[#15803d]" : "text-accent"}`}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                <td className="num text-end">{m.balanceAfter}</td>
                <td className="text-sm text-muted">{m.actor ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={q.data.pages} onPage={setPage} />
    </>
  );
}

function AdjustDialog({ variant, onClose, onDone }: { variant: VariantRow | null; onClose: () => void; onDone: () => void }) {
  const { t } = useAdmin();
  const [reason, setReason] = useState<Reason>("RECEIVED");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const { busy, run } = useSubmit();
  const n = Number(amount);
  const counting = reason === "COUNTED";
  const sign = reason === "DAMAGED" ? -1 : reason === "ADJUSTED" ? 1 : 1;
  const after = !variant || amount === "" || !Number.isFinite(n) ? null : counting ? n : variant.stock + sign * n;

  async function submit() {
    if (!variant || after === null) return;
    const line = counting ? { variantId: variant.variantId, count: n } : { variantId: variant.variantId, delta: sign * n };
    const ok = await run(() => adminApi("/admin/inventory/adjust", { method: "POST", body: { lines: [line], reason, note: note.trim() || undefined } }), "stockSaved");
    if (ok !== undefined) {
      setAmount("");
      setNote("");
      onDone();
    }
  }

  return (
    <Dialog open={Boolean(variant)} onClose={onClose} title={variant ? `${t("adjustStock")}: ${variant.name}` : ""}>
      {variant && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <p className="text-muted">
            {variant.variant} · <span className="num">{variant.sku}</span> · {t("inStockN", { n: variant.stock })}
          </p>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{t("reason")}</legend>
            <div className="flex flex-wrap gap-2">
              {(["RECEIVED", "RETURNED", "DAMAGED", "ADJUSTED", "COUNTED"] as Reason[]).map((r) => (
                <label key={r} className="chip">
                  <input type="radio" className="sr-only" name="reason" checked={reason === r} onChange={() => setReason(r)} />
                  {t(REASON_KEY[r])}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span>{counting ? t("countedTotal") : reason === "DAMAGED" ? t("howManyDamaged") : reason === "ADJUSTED" ? t("changeBy") : t("howManyAdded")}</span>
            <input className="input num" type="number" inputMode="numeric" min={reason === "ADJUSTED" ? -100000 : 0} max={100000} required value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
            {reason === "ADJUSTED" && <span className="text-xs text-muted">{t("changeByHint")}</span>}
          </label>
          <label className="field">
            <span>
              {t("notes")} <span className="font-normal text-muted">({t("optional")})</span>
            </span>
            <input className="input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={t("stockNoteHint")} />
          </label>
          {after !== null && (
            <p className={`rounded-xl px-4 py-3 font-semibold ${after < 0 ? "bg-[#fde0e0] text-[#8a1c1c]" : "bg-surface-2"}`}>{after < 0 ? t("belowZero") : t("stockWillBe", { n: after })}</p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              {t("cancel")}
            </button>
            <button className="btn btn-primary btn-sm" disabled={busy || after === null || after < 0 || (!counting && n === 0)}>
              {busy ? t("saving") : t("save")}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

/** Scan (or type) every barcode in a delivery, check the list, then add it all to stock at once. */
function ReceiveDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useAdmin();
  const [codes, setCodes] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [lines, setLines] = useState<ScanLine[] | null>(null);
  const [note, setNote] = useState("");
  const { busy, run } = useSubmit();

  async function check() {
    const r = await run(() => adminApi<{ lines: ScanLine[] }>("/admin/inventory/scan", { method: "POST", body: { codes } }), null);
    if (r) setLines(r.lines);
  }
  async function apply() {
    if (!lines) return;
    const ok = lines.filter((l) => l.variant && l.quantity > 0).map((l) => ({ variantId: l.variant!.variantId, delta: l.quantity }));
    if (!ok.length) return;
    const r = await run(() => adminApi("/admin/inventory/adjust", { method: "POST", body: { lines: ok, reason: "RECEIVED", note: note.trim() || undefined } }), "stockSaved");
    if (r !== undefined) {
      setCodes([]);
      setLines(null);
      setNote("");
      onDone();
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={t("receiveDelivery")} wide>
      {!lines ? (
        <div className="space-y-4">
          <p className="text-muted">{t("receiveIntro")}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const c = input.trim();
              if (c.length >= 2) setCodes((l) => [...l, c]);
              setInput("");
            }}
          >
            <label className="field">
              <span>{t("scanHere")}</span>
              <input className="input num" autoFocus value={input} onChange={(e) => setInput(e.target.value)} inputMode="numeric" autoComplete="off" />
            </label>
          </form>
          {codes.length > 0 && (
            <p className="text-sm">
              {t("scannedN", { n: codes.length })}{" "}
              <button type="button" className="text-muted underline" onClick={() => setCodes((c) => c.slice(0, -1))}>
                {t("undoLast")}
              </button>
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              {t("cancel")}
            </button>
            <button type="button" className="btn btn-primary btn-sm" disabled={!codes.length || busy} onClick={check}>
              {t("checkList")}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <ul className="max-h-[45svh] divide-y divide-line overflow-y-auto rounded-xl ring-1 ring-line">
            {lines.map((l, i) => (
              <li key={l.code} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">
                  {l.variant ? (
                    <>
                      <span className="block truncate font-semibold">{l.variant.name}</span>
                      <span className="text-xs text-muted">
                        {l.variant.variant} · <span className="num">{l.variant.sku}</span> · {t("inStockN", { n: l.variant.stock })}
                      </span>
                    </>
                  ) : (
                    <span className="font-semibold text-accent">
                      {t("unknownCode")} <span className="num">{l.code}</span>
                    </span>
                  )}
                </span>
                {l.variant && (
                  <>
                    <label className="sr-only" htmlFor={`rq-${i}`}>
                      {t("quantity")}
                    </label>
                    <input id={`rq-${i}`} type="number" min={0} className="input num !min-h-9 !w-24 !py-1" value={l.quantity} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, quantity: Math.max(0, Number(e.target.value) || 0) } : x)))} />
                  </>
                )}
              </li>
            ))}
          </ul>
          <label className="field">
            <span>
              {t("notes")} <span className="font-normal text-muted">({t("optional")})</span>
            </span>
            <input className="input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={t("deliveryNoteHint")} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLines(null)}>
              {t("back")}
            </button>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy || !lines.some((l) => l.variant && l.quantity > 0)} onClick={apply}>
              {t("addToStockN", { n: lines.filter((l) => l.variant).reduce((s, l) => s + l.quantity, 0) })}
            </button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
