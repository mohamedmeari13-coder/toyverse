"use client";

import { useState } from "react";
import Link from "next/link";
import { ORDER_STATUS_LABELS, pickText, type OrderStatus } from "@toyverse/shared";
import { dateTime, money, phoneText, whatsappLink } from "@/lib/format";
import { adminApi, fromMinor, toMinor } from "../api";
import { useAdmin } from "../context";
import { Badge, Card, Dialog, ErrorBox, Loading, ORDER_TONE, PageHeader, Toggle, useData, useSubmit } from "../ui";

interface Detail {
  id: string;
  number: string;
  status: OrderStatus;
  statusLabel: string;
  paymentLabel: string;
  channel: string;
  name: string;
  email: string | null;
  phone: string;
  locale: string;
  fulfilment: "DELIVERY" | "PICKUP";
  zone: string | null;
  pickup: string | null;
  address: { line: string } | null;
  notes: string | null;
  giftWrap: boolean;
  giftMessage: string | null;
  paymentMethod: string;
  couponCode: string | null;
  subtotalMinor: number;
  discountMinor: number;
  deliveryMinor: number;
  codFeeMinor: number;
  giftWrapMinor: number;
  giftCardMinor: number;
  totalMinor: number;
  vatMinor: number;
  vatPercent: number;
  courier: string | null;
  trackingCode: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  next: OrderStatus[];
  items: { id: string; sku: string; name: string; variantName: string | null; unitMinor: number; quantity: number; discountMinor: number; totalMinor: number; bundleId: string | null; variant: { stock: number; barcode: string | null; product: { id: string; slug: string } } | null }[];
  events: { id: string; status: OrderStatus | null; note: string | null; visibleToCustomer: boolean; actor: string | null; createdAt: string }[];
  payments: { id: string; provider: string; status: string; amountMinor: number; refundedMinor: number; cardBrand: string | null; installments: number | null; failureReason: string | null; environment: string; createdAt: string; refunds: { id: string; amountMinor: number; reason: string | null; status: string; createdAt: string }[] }[];
  invoices: { id: string; number: string; kind: string; issuedAt: string }[];
  customer: { id: string; name: string; ordersCount: number; spentMinor: number; tags: string[]; note: string | null } | null;
  refundable: { paymentId: string; provider: string; leftMinor: number }[];
}

export function OrderDetail({ id }: { id: string }) {
  const { t, locale, can } = useAdmin();
  const q = useData<Detail>(`/admin/orders/${id}`);
  const [moving, setMoving] = useState<OrderStatus | null>(null);
  const [refunding, setRefunding] = useState(false);
  const [note, setNote] = useState("");
  const [noteVisible, setNoteVisible] = useState(false);
  const { busy, run } = useSubmit();

  if (q.error && !q.data) return <ErrorBox error={q.error} retry={q.reload} />;
  const o = q.data;
  if (!o) return <Loading />;
  const manage = can("orders.manage");
  const grand = o.totalMinor + o.giftCardMinor;

  async function addNote() {
    const ok = await run(() => adminApi(`/admin/orders/${id}/note`, { method: "POST", body: { note: note.trim(), visibleToCustomer: noteVisible } }), "noteAdded");
    if (ok !== undefined) {
      setNote("");
      void q.reload();
    }
  }
  async function refreshPayment(pid: string) {
    const ok = await run(() => adminApi(`/admin/payments/${pid}/refresh`, { method: "POST" }), "paymentChecked");
    if (ok !== undefined) void q.reload();
  }

  return (
    <>
      <PageHeader
        title={`${t("orderNo")} ${o.number}`}
        back={{ href: "/admin/orders", label: t("navOrders") }}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={ORDER_TONE[o.status]}>{o.statusLabel}</Badge>
            <span>{dateTime(o.createdAt, locale)}</span>
            <span>· {o.paymentLabel}</span>
            {o.paidAt && <Badge tone="good">{t("paid")}</Badge>}
          </span>
        }
        actions={
          <>
            <a className="btn btn-ghost btn-sm" href={`/api/v1/admin/orders/${o.id}/slip`} target="_blank" rel="noopener">
              🖨 {t("packingSlip")}
            </a>
            {can("orders.refund") && o.refundable.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRefunding(true)}>
                {t("refund")}
              </button>
            )}
          </>
        }
      />

      {manage && o.next.length > 0 && (
        <div className="card mb-6 flex flex-wrap items-center gap-2 p-4">
          <span className="me-2 font-semibold">{t("moveTo")}</span>
          {o.next.map((s) => (
            <button key={s} type="button" className={`btn btn-sm ${s === "CANCELLED" ? "btn-ghost text-accent" : "btn-primary"}`} onClick={() => setMoving(s)}>
              {pickText(ORDER_STATUS_LABELS[s], locale)}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Card title={t("itemsTitle")}>
            <div className="-mx-2 overflow-x-auto">
              <table className="atable">
                <thead>
                  <tr>
                    <th scope="col">{t("product")}</th>
                    <th scope="col" className="text-end">
                      {t("quantity")}
                    </th>
                    <th scope="col" className="text-end">
                      {t("price")}
                    </th>
                    <th scope="col" className="text-end">
                      {t("total")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {o.items.map((i) => (
                    <tr key={i.id}>
                      <td>
                        {i.variant ? (
                          <Link href={`/admin/products/${i.variant.product.id}`} className="font-semibold hover:text-primary hover:underline">
                            {i.name}
                          </Link>
                        ) : (
                          <span className="font-semibold">{i.name}</span>
                        )}
                        <span className="block text-xs text-muted">
                          {i.variantName ? `${i.variantName} · ` : ""}
                          <span className="num">{i.sku}</span>
                          {i.variant && ` · ${t("inStockN", { n: i.variant.stock })}`}
                        </span>
                      </td>
                      <td className="num text-end">{i.quantity}</td>
                      <td className="num whitespace-nowrap text-end">{money(i.unitMinor, locale)}</td>
                      <td className="num whitespace-nowrap text-end font-semibold">{money(i.totalMinor, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="mt-4 ms-auto max-w-sm space-y-1.5 text-sm">
              <Row label={t("subtotal")} value={money(o.subtotalMinor, locale)} />
              {o.discountMinor > 0 && <Row label={`${t("discount")}${o.couponCode ? ` (${o.couponCode})` : ""}`} value={`−${money(o.discountMinor, locale)}`} />}
              {o.fulfilment === "DELIVERY" && <Row label={t("delivery")} value={o.deliveryMinor ? money(o.deliveryMinor, locale) : t("free")} />}
              {o.codFeeMinor > 0 && <Row label={t("codFee")} value={money(o.codFeeMinor, locale)} />}
              {o.giftWrapMinor > 0 && <Row label={t("giftWrap")} value={money(o.giftWrapMinor, locale)} />}
              <Row label={t("orderTotal")} value={money(grand, locale)} strong />
              {o.giftCardMinor > 0 && <Row label={t("paidGiftCard")} value={`−${money(o.giftCardMinor, locale)}`} />}
              {o.giftCardMinor > 0 && <Row label={t("toPay")} value={money(o.totalMinor, locale)} strong />}
              <Row label={t("vatIncluded", { n: o.vatPercent })} value={money(o.vatMinor, locale)} muted />
            </dl>
          </Card>

          <Card title={t("timeline")}>
            <ol className="space-y-3 border-s-2 border-line ps-4">
              {[...o.events].reverse().map((e) => (
                <li key={e.id} className="relative">
                  <span className={`absolute -start-[1.4rem] top-1.5 size-3 rounded-full ${e.status ? "bg-primary" : "bg-line"}`} aria-hidden />
                  <p className="text-sm">
                    {e.status && <strong>{pickText(ORDER_STATUS_LABELS[e.status], locale)}</strong>}
                    {e.status && e.note ? " · " : ""}
                    {e.note && <span className="whitespace-pre-line">{e.note}</span>}
                  </p>
                  <p className="text-xs text-muted">
                    {dateTime(e.createdAt, locale)}
                    {e.actor ? ` · ${e.actor}` : ""}
                    {e.visibleToCustomer ? ` · ${t("customerSees")}` : ` · ${t("staffOnly")}`}
                  </p>
                </li>
              ))}
            </ol>
            {manage && (
              <form
                className="mt-5 space-y-2 border-t border-line pt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (note.trim()) void addNote();
                }}
              >
                <label className="field">
                  <span>{t("addNote")}</span>
                  <textarea className="input" rows={2} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={noteVisible} onChange={(e) => setNoteVisible(e.target.checked)} />
                    {t("showToCustomer")}
                  </label>
                  <button className="btn btn-primary btn-sm" disabled={busy || !note.trim()}>
                    {t("addNoteGo")}
                  </button>
                </div>
              </form>
            )}
          </Card>

          <Card title={t("payments")}>
            {o.payments.length === 0 ? (
              <p className="text-sm text-muted">{o.paymentMethod === "COD" || o.paymentMethod === "IN_STORE" ? t("collectN", { n: money(o.totalMinor, locale) }) : t("noPayments")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {o.payments.map((p) => (
                  <li key={p.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {p.provider}
                        {p.environment !== "live" && <Badge tone="warn">{t("testPayment")}</Badge>}
                      </span>
                      <span className="num font-semibold">{money(p.amountMinor, locale)}</span>
                    </div>
                    <p className="text-sm text-muted">
                      {p.status}
                      {p.cardBrand ? ` · ${p.cardBrand}` : ""}
                      {p.installments && p.installments > 1 ? ` · ${t("installmentsN", { n: p.installments })}` : ""}
                      {p.refundedMinor > 0 ? ` · ${t("refundedN", { n: money(p.refundedMinor, locale) })}` : ""}
                      {p.failureReason ? ` · ${p.failureReason}` : ""}
                    </p>
                    {p.status === "PENDING" && manage && (
                      <button type="button" className="mt-1 text-sm font-semibold text-primary underline" onClick={() => refreshPayment(p.id)} disabled={busy}>
                        {t("askProvider")}
                      </button>
                    )}
                    {p.refunds.map((r) => (
                      <p key={r.id} className="mt-1 text-sm">
                        ↩ <span className="num">{money(r.amountMinor, locale)}</span> · {r.status} · {r.reason} · {dateTime(r.createdAt, locale)}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            )}
            {o.invoices.length > 0 && (
              <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
                {t("invoices")}:{" "}
                {o.invoices.map((i) => (
                  <span key={i.id} className="num me-2">
                    {i.number} ({i.kind === "CREDIT_NOTE" ? t("creditNote") : t("receipt")})
                  </span>
                ))}
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title={t("customer")}>
            <p className="font-semibold">{o.name}</p>
            <p className="num">
              <a href={`tel:${o.phone}`} className="underline">
                {phoneText(o.phone)}
              </a>{" "}
              ·{" "}
              <a href={whatsappLink(o.phone)} target="_blank" rel="noopener" className="text-sm text-primary underline">
                WhatsApp
              </a>
            </p>
            {o.email && (
              <p className="text-sm" dir="ltr">
                <a href={`mailto:${o.email}`} className="underline">
                  {o.email}
                </a>
              </p>
            )}
            {o.customer && (
              <p className="mt-2 text-sm text-muted">
                <Link href={`/admin/customers/${o.customer.id}`} className="font-semibold text-primary underline">
                  {t("customerFile")}
                </Link>{" "}
                · {t("nOrders", { n: o.customer.ordersCount })} · {money(o.customer.spentMinor, locale)}
              </p>
            )}
          </Card>
          <Card title={o.fulfilment === "PICKUP" ? t("pickup") : t("delivery")}>
            {o.fulfilment === "PICKUP" ? <p>{o.pickup}</p> : <p>{o.address?.line}</p>}
            {o.zone && <p className="text-sm text-muted">{o.zone}</p>}
            {(o.courier || o.trackingCode) && (
              <p className="mt-2 text-sm">
                {o.courier} <span className="num">{o.trackingCode}</span>
              </p>
            )}
            {o.notes && (
              <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm" dir="auto">
                <strong>{t("customerNote")}:</strong> {o.notes}
              </p>
            )}
            {o.giftWrap && (
              <p className="mt-3 rounded-xl bg-[#fff1c7] p-3 text-sm" dir="auto">
                🎁 <strong>{t("giftWrap")}</strong>
                {o.giftMessage ? `: ${o.giftMessage}` : ""}
              </p>
            )}
          </Card>
          {o.cancelReason && (
            <Card title={t("cancelReason")}>
              <p dir="auto">{o.cancelReason}</p>
            </Card>
          )}
        </div>
      </div>

      <MoveDialog order={o} to={moving} onClose={() => setMoving(null)} onDone={() => (setMoving(null), void q.reload())} />
      <RefundDialog order={o} open={refunding} onClose={() => setRefunding(false)} onDone={() => (setRefunding(false), void q.reload())} />
    </>
  );
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "border-t border-line pt-1.5 text-base font-bold" : ""} ${muted ? "text-muted" : ""}`}>
      <dt>{label}</dt>
      <dd className="num">{value}</dd>
    </div>
  );
}

function MoveDialog({ order, to, onClose, onDone }: { order: Detail; to: OrderStatus | null; onClose: () => void; onDone: () => void }) {
  const { t, locale } = useAdmin();
  const [note, setNote] = useState("");
  const [courier, setCourier] = useState(order.courier ?? "");
  const [tracking, setTracking] = useState(order.trackingCode ?? "");
  const [notify, setNotify] = useState(true);
  const { busy, run } = useSubmit();
  const cancel = to === "CANCELLED";

  async function submit() {
    if (!to) return;
    const ok = await run(() => adminApi(`/admin/orders/${order.id}/status`, { method: "POST", body: { status: to, note: note.trim() || undefined, courier: courier.trim() || undefined, trackingCode: tracking.trim() || undefined, notify } }), "statusChanged");
    if (ok !== undefined) {
      setNote("");
      onDone();
    }
  }

  return (
    <Dialog open={Boolean(to)} onClose={onClose} title={to ? `${t("moveTo")} ${pickText(ORDER_STATUS_LABELS[to], locale)}` : ""}>
      {to && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {cancel && <p className="rounded-xl bg-[#fde0e0] p-3 text-sm font-semibold text-[#8a1c1c]">{order.paidAt ? t("cancelPaidWarn") : t("cancelWarn")}</p>}
          {to === "OUT_FOR_DELIVERY" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field">
                <span>{t("courier")}</span>
                <input className="input" value={courier} maxLength={60} onChange={(e) => setCourier(e.target.value)} />
              </label>
              <label className="field">
                <span>{t("trackingCode")}</span>
                <input className="input num" dir="ltr" value={tracking} maxLength={80} onChange={(e) => setTracking(e.target.value)} />
              </label>
            </div>
          )}
          <label className="field">
            <span>
              {cancel ? t("cancelReason") : t("noteForCustomer")} {!cancel && <span className="font-normal text-muted">({t("optional")})</span>}
            </span>
            <textarea className="input" rows={2} value={note} maxLength={500} required={cancel} onChange={(e) => setNote(e.target.value)} />
          </label>
          <Toggle label={t("tellCustomer")} hint={t("tellCustomerHint")} checked={notify} onChange={setNotify} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              {t("back")}
            </button>
            <button className={`btn btn-sm ${cancel ? "btn-accent" : "btn-primary"}`} disabled={busy}>
              {busy ? t("saving") : t("confirmGo")}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

function RefundDialog({ order, open, onClose, onDone }: { order: Detail; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t, locale } = useAdmin();
  const [paymentId, setPaymentId] = useState(order.refundable[0]?.paymentId ?? "");
  const [all, setAll] = useState(true);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(true);
  const { busy, run } = useSubmit();
  const pay = order.refundable.find((p) => p.paymentId === paymentId);
  const minor = all ? (pay?.leftMinor ?? 0) : (toMinor(amount) ?? 0);

  async function submit() {
    if (!pay) return;
    const ok = await run(() => adminApi(`/admin/orders/${order.id}/refund`, { method: "POST", body: { paymentId, amountMinor: all ? null : minor, reason: reason.trim(), restock } }), "refundDone");
    if (ok !== undefined) onDone();
  }

  return (
    <Dialog open={open} onClose={onClose} title={t("refund")}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {order.refundable.length > 1 && (
          <label className="field">
            <span>{t("payment")}</span>
            <select className="input" value={paymentId} onChange={(e) => setPaymentId(e.target.value)}>
              {order.refundable.map((p) => (
                <option key={p.paymentId} value={p.paymentId}>
                  {p.provider} · {money(p.leftMinor, locale)}
                </option>
              ))}
            </select>
          </label>
        )}
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">{t("howMuch")}</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="refund-all" checked={all} onChange={() => setAll(true)} />
            {t("refundAll", { n: money(pay?.leftMinor ?? 0, locale) })}
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="refund-all" checked={!all} onChange={() => setAll(false)} />
            {t("refundPart")}
          </label>
          {!all && <input className="input num" inputMode="decimal" aria-label={t("howMuch")} value={amount} placeholder={fromMinor(pay?.leftMinor)} onChange={(e) => setAmount(e.target.value)} />}
        </fieldset>
        <label className="field">
          <span>{t("reason")}</span>
          <input className="input" required minLength={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <Toggle label={t("restock")} hint={t("restockHint")} checked={restock} onChange={setRestock} />
        <p className="text-sm text-muted">{t("refundNote")}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            {t("cancel")}
          </button>
          <button className="btn btn-accent btn-sm" disabled={busy || !pay || minor <= 0 || minor > (pay?.leftMinor ?? 0) || reason.trim().length < 2}>
            {t("refundGo", { n: money(minor, locale) })}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
