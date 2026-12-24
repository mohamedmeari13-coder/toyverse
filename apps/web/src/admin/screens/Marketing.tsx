"use client";

import { useState } from "react";
import { pickText, type LocalizedText } from "@toyverse/shared";
import { date, dateTime, money } from "@/lib/format";
import { adminApi, fromMinor, toMinor } from "../api";
import { useAdmin } from "../context";
import { Badge, cleanText, Dialog, Empty, LangText, Loaded, MoneyField, NumberField, PageHeader, SelectField, TextField, Toggle, useData, useSubmit } from "../ui";

interface Coupon {
  id: string;
  code: string;
  kind: "PERCENT" | "FIXED" | "FREE_DELIVERY";
  value: number;
  description: LocalizedText | null;
  minSubtotalMinor: number;
  maxDiscountMinor: number | null;
  productIds: string[];
  categoryIds: string[];
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  usedCount: number;
  isActive: boolean;
  discountGivenMinor: number;
}
type CouponDraft = Omit<Coupon, "id" | "usedCount" | "discountGivenMinor" | "description" | "startsAt" | "endsAt"> & { id?: string; description: LocalizedText; startsAt: string; endsAt: string };

const dayInput = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

export function Coupons() {
  const { t, locale } = useAdmin();
  const q = useData<Coupon[]>("/admin/coupons");
  const cats = useData<{ id: string; name: LocalizedText }[]>("/admin/categories");
  const [d, setD] = useState<CouponDraft | null>(null);
  const { busy, errors, run } = useSubmit();
  const now = Date.now();

  async function save() {
    if (!d) return;
    const body = {
      code: d.code.trim(),
      kind: d.kind,
      value: d.kind === "FIXED" ? d.value : d.kind === "PERCENT" ? d.value : 0,
      description: cleanText(d.description) ?? undefined,
      minSubtotalMinor: d.minSubtotalMinor,
      maxDiscountMinor: d.maxDiscountMinor,
      productIds: d.productIds,
      categoryIds: d.categoryIds,
      startsAt: d.startsAt ? new Date(`${d.startsAt}T00:00:00`).toISOString() : null,
      endsAt: d.endsAt ? new Date(`${d.endsAt}T23:59:59`).toISOString() : null,
      usageLimit: d.usageLimit,
      perCustomerLimit: d.perCustomerLimit,
      isActive: d.isActive,
    };
    const ok = await run(() => (d.id ? adminApi(`/admin/coupons/${d.id}`, { method: "PUT", body }) : adminApi("/admin/coupons", { method: "POST", body })));
    if (ok !== undefined) {
      setD(null);
      void q.reload();
    }
  }

  const offText = (c: Pick<Coupon, "kind" | "value">) => (c.kind === "PERCENT" ? `${c.value}%` : c.kind === "FIXED" ? money(c.value, locale) : t("freeDelivery"));

  return (
    <>
      <PageHeader
        title={t("navCoupons")}
        subtitle={t("couponsIntro")}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setD({ code: "", kind: "PERCENT", value: 10, description: {}, minSubtotalMinor: 0, maxDiscountMinor: null, productIds: [], categoryIds: [], startsAt: "", endsAt: "", usageLimit: null, perCustomerLimit: 1, isActive: true })}>
            + {t("newCoupon")}
          </button>
        }
      />
      <Loaded q={q}>
        {(list) =>
          list.length === 0 ? (
            <Empty>{t("noCoupons")}</Empty>
          ) : (
            <div className="card overflow-x-auto">
              <table className="atable">
                <thead>
                  <tr>
                    <th scope="col">{t("code")}</th>
                    <th scope="col">{t("discount")}</th>
                    <th scope="col">{t("whenValid")}</th>
                    <th scope="col" className="text-end">
                      {t("used")}
                    </th>
                    <th scope="col" className="text-end">
                      {t("discountGiven")}
                    </th>
                    <th scope="col">
                      <span className="sr-only">{t("actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((c) => {
                    const ended = c.endsAt && new Date(c.endsAt).getTime() < now;
                    const used = c.usageLimit !== null && c.usedCount >= c.usageLimit;
                    return (
                      <tr key={c.id}>
                        <td>
                          <span className="num font-bold">{c.code}</span>
                          <span className="ms-2">{!c.isActive ? <Badge>{t("inactive")}</Badge> : ended ? <Badge tone="warn">{t("ended")}</Badge> : used ? <Badge tone="warn">{t("usedUp")}</Badge> : <Badge tone="good">{t("active")}</Badge>}</span>
                          {c.description && <span className="block text-xs text-muted">{pickText(c.description, locale)}</span>}
                        </td>
                        <td>
                          {offText(c)}
                          {c.minSubtotalMinor > 0 && <span className="block text-xs text-muted">{t("fromN", { n: money(c.minSubtotalMinor, locale) })}</span>}
                        </td>
                        <td className="whitespace-nowrap text-sm text-muted">{c.startsAt || c.endsAt ? `${c.startsAt ? date(c.startsAt, locale, "short") : "…"} – ${c.endsAt ? date(c.endsAt, locale, "short") : "…"}` : t("always")}</td>
                        <td className="num text-end">
                          {c.usedCount}
                          {c.usageLimit ? ` / ${c.usageLimit}` : ""}
                        </td>
                        <td className="num whitespace-nowrap text-end">{money(c.discountGivenMinor, locale)}</td>
                        <td className="text-end">
                          <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setD({ ...c, description: c.description ?? {}, startsAt: dayInput(c.startsAt), endsAt: dayInput(c.endsAt) })}>
                            {t("edit")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        }
      </Loaded>

      <Dialog open={Boolean(d)} onClose={() => setD(null)} title={d?.id ? t("editCoupon") : t("newCoupon")} wide>
        {d && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField label={t("code")} value={d.code} onChange={(code) => setD({ ...d, code: code.toUpperCase().replace(/\s/g, "") })} dir="ltr" required maxLength={30} hint={t("codeHint")} error={errors.code} />
              <SelectField label={t("discountKind")} value={d.kind} onChange={(kind) => setD({ ...d, kind, value: kind === "PERCENT" ? 10 : kind === "FIXED" ? 2000 : 0 })} options={[{ value: "PERCENT", label: t("kindPercent") }, { value: "FIXED", label: t("kindFixed") }, { value: "FREE_DELIVERY", label: t("freeDelivery") }]} />
              {d.kind === "PERCENT" ? (
                <NumberField label={t("percentOff")} value={d.value} onChange={(v) => setD({ ...d, value: v ?? 0 })} min={1} max={100} suffix="%" error={errors.value} />
              ) : d.kind === "FIXED" ? (
                <MoneyField label={t("amountOff")} value={d.value} onChange={(v) => setD({ ...d, value: v ?? 0 })} error={errors.value} />
              ) : (
                <span />
              )}
            </div>
            <LangText label={t("couponNote")} value={d.description} onChange={(description) => setD({ ...d, description })} maxLength={200} hint={t("couponNoteHint")} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MoneyField label={t("minOrder")} value={d.minSubtotalMinor} onChange={(v) => setD({ ...d, minSubtotalMinor: v ?? 0 })} />
              {d.kind === "PERCENT" ? <MoneyField label={t("maxDiscount")} value={d.maxDiscountMinor} onChange={(maxDiscountMinor) => setD({ ...d, maxDiscountMinor })} hint={t("emptyNoLimit")} /> : <span />}
              <NumberField label={t("usageLimit")} value={d.usageLimit} onChange={(usageLimit) => setD({ ...d, usageLimit })} min={1} hint={t("emptyNoLimit")} />
              <NumberField label={t("perCustomer")} value={d.perCustomerLimit} onChange={(perCustomerLimit) => setD({ ...d, perCustomerLimit })} min={1} hint={t("emptyNoLimit")} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label={t("startsOn")} type="date" value={d.startsAt} onChange={(startsAt) => setD({ ...d, startsAt })} />
              <TextField label={t("endsOn")} type="date" value={d.endsAt} onChange={(endsAt) => setD({ ...d, endsAt })} error={errors.endsAt} />
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{t("onlyCategories")}</legend>
              <div className="flex flex-wrap gap-2">
                {(cats.data ?? []).map((c) => (
                  <label key={c.id} className="chip !min-h-9 !text-sm">
                    <input type="checkbox" className="sr-only" checked={d.categoryIds.includes(c.id)} onChange={(e) => setD({ ...d, categoryIds: e.target.checked ? [...d.categoryIds, c.id] : d.categoryIds.filter((x) => x !== c.id) })} />
                    {pickText(c.name, locale)}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted">{t("onlyCategoriesHint")}</p>
            </fieldset>
            <Toggle label={t("couponOn")} checked={d.isActive} onChange={(isActive) => setD({ ...d, isActive })} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setD(null)}>
                {t("cancel")}
              </button>
              <button className="btn btn-primary btn-sm" disabled={busy}>
                {busy ? t("saving") : t("save")}
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}

interface GiftCard {
  id: string;
  last4: string;
  initialMinor: number;
  balanceMinor: number;
  status: string;
  expiresAt: string | null;
  issuedToEmail: string | null;
  note: string | null;
  createdAt: string;
  customer: { id: string; name: string } | null;
  transactions: { id: string; amountMinor: number; kind: string; createdAt: string }[];
}

export function GiftCards() {
  const { t, locale } = useAdmin();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const q = useData<GiftCard[]>(`/admin/gift-cards${query ? `?q=${encodeURIComponent(query)}` : ""}`);
  const [issuing, setIssuing] = useState(false);
  const [issued, setIssued] = useState<{ code: string; last4: string } | null>(null);
  const [adjusting, setAdjusting] = useState<GiftCard | null>(null);
  const [form, setForm] = useState({ amount: "100", email: "", recipientName: "", message: "", expires: "", note: "" });
  const [adj, setAdj] = useState({ amount: "", cancel: false, note: "" });
  const { busy, run } = useSubmit();

  async function issue() {
    const amountMinor = toMinor(form.amount) ?? 0;
    const r = await run(
      () =>
        adminApi<{ code: string; last4: string }>("/admin/gift-cards", {
          method: "POST",
          body: { amountMinor, email: form.email.trim() || undefined, recipientName: form.recipientName.trim() || undefined, message: form.message.trim() || undefined, note: form.note.trim() || undefined, expiresAt: form.expires ? new Date(`${form.expires}T23:59:59`).toISOString() : null },
        }),
      "giftCardIssued",
    );
    if (r) {
      setIssuing(false);
      setIssued(r);
      setForm({ amount: "100", email: "", recipientName: "", message: "", expires: "", note: "" });
      void q.reload();
    }
  }
  async function adjust() {
    if (!adjusting) return;
    const delta = toMinor(adj.amount.replace(/^[-−]/, "")) ?? 0;
    const sign = /^[-−]/.test(adj.amount.trim()) ? -1 : 1;
    const ok = await run(() => adminApi(`/admin/gift-cards/${adjusting.id}/adjust`, { method: "POST", body: { deltaMinor: adj.cancel ? 0 : sign * delta, cancel: adj.cancel, note: adj.note.trim() } }));
    if (ok !== undefined) {
      setAdjusting(null);
      setAdj({ amount: "", cancel: false, note: "" });
      void q.reload();
    }
  }

  return (
    <>
      <PageHeader
        title={t("navGiftCards")}
        subtitle={t("giftCardsIntro")}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setIssuing(true)}>
            + {t("issueGiftCard")}
          </button>
        }
      />
      <form
        className="mb-4 flex max-w-md items-end gap-2"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search.trim());
        }}
      >
        <label className="field flex-1">
          <span>{t("last4")}</span>
          <input className="input num" value={search} maxLength={20} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <button className="btn btn-ghost">{t("search")}</button>
      </form>
      {issued && (
        <div className="card mb-4 p-5 ring-2 ring-pop" role="status">
          <p className="font-bold">{t("giftCardCodeOnce")}</p>
          <p className="num my-2 text-2xl font-bold tracking-wider">{issued.code}</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void navigator.clipboard?.writeText(issued.code)}>
              {t("copy")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIssued(null)}>
              {t("doneSaved")}
            </button>
          </div>
        </div>
      )}
      <Loaded q={q}>
        {(list) =>
          list.length === 0 ? (
            <Empty>{t("noGiftCards")}</Empty>
          ) : (
            <div className="card overflow-x-auto">
              <table className="atable">
                <thead>
                  <tr>
                    <th scope="col">{t("card")}</th>
                    <th scope="col" className="text-end">
                      {t("balance")}
                    </th>
                    <th scope="col">{t("issuedTo")}</th>
                    <th scope="col">{t("expires")}</th>
                    <th scope="col">
                      <span className="sr-only">{t("actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((g) => (
                    <tr key={g.id}>
                      <td>
                        <span className="num font-bold">•••• {g.last4}</span> {g.status !== "ACTIVE" && <Badge tone="bad">{t("cancelled")}</Badge>}
                        <span className="block text-xs text-muted">{dateTime(g.createdAt, locale)}</span>
                      </td>
                      <td className="num whitespace-nowrap text-end">
                        <strong>{money(g.balanceMinor, locale)}</strong>
                        <span className="block text-xs text-muted">{t("ofN", { n: money(g.initialMinor, locale) })}</span>
                      </td>
                      <td className="text-sm">{g.customer?.name ?? g.issuedToEmail ?? "—"}</td>
                      <td className="text-sm text-muted">{g.expiresAt ? date(g.expiresAt, locale, "short") : t("never")}</td>
                      <td className="text-end">
                        {g.status === "ACTIVE" && (
                          <button type="button" className="btn btn-ghost btn-sm !min-h-9" onClick={() => setAdjusting(g)}>
                            {t("adjustBalance")}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </Loaded>

      <Dialog open={issuing} onClose={() => setIssuing(false)} title={t("issueGiftCard")}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void issue();
          }}
        >
          <MoneyField label={t("amount")} value={toMinor(form.amount)} onChange={(v) => setForm({ ...form, amount: fromMinor(v) })} required hint={t("giftCardRange")} />
          <TextField label={`${t("email")} (${t("optional")})`} type="email" dir="ltr" value={form.email} onChange={(email) => setForm({ ...form, email })} hint={t("giftCardEmailHint")} />
          {form.email && (
            <>
              <TextField label={t("recipientName")} value={form.recipientName} onChange={(recipientName) => setForm({ ...form, recipientName })} maxLength={80} />
              <TextField label={t("message")} value={form.message} onChange={(message) => setForm({ ...form, message })} maxLength={300} />
            </>
          )}
          <TextField label={`${t("expires")} (${t("optional")})`} type="date" value={form.expires} onChange={(expires) => setForm({ ...form, expires })} />
          <TextField label={`${t("notes")} (${t("optional")})`} value={form.note} onChange={(note) => setForm({ ...form, note })} maxLength={300} hint={t("staffOnly")} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIssuing(false)}>
              {t("cancel")}
            </button>
            <button className="btn btn-primary btn-sm" disabled={busy || (toMinor(form.amount) ?? 0) < 1000}>
              {t("issueGo")}
            </button>
          </div>
        </form>
      </Dialog>

      <Dialog open={Boolean(adjusting)} onClose={() => setAdjusting(null)} title={adjusting ? `${t("adjustBalance")} •••• ${adjusting.last4}` : ""}>
        {adjusting && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void adjust();
            }}
          >
            <p className="text-muted">{t("balanceNow", { n: money(adjusting.balanceMinor, locale) })}</p>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={adj.cancel} onChange={(e) => setAdj({ ...adj, cancel: e.target.checked })} />
              {t("cancelCard")}
            </label>
            {!adj.cancel && (
              <label className="field">
                <span>{t("addOrTake")}</span>
                <input className="input num" inputMode="decimal" value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} placeholder="50 / -20" />
              </label>
            )}
            <label className="field">
              <span>{t("reason")}</span>
              <input className="input" required minLength={2} maxLength={300} value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdjusting(null)}>
                {t("cancel")}
              </button>
              <button className={`btn btn-sm ${adj.cancel ? "btn-accent" : "btn-primary"}`} disabled={busy || adj.note.trim().length < 2 || (!adj.cancel && !toMinor(adj.amount.replace(/^[-−]/, "")))}>
                {t("save")}
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
