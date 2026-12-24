import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, pickText, type LocalizedText } from "@toyverse/shared";
import { PrintButton } from "@/components/flow/PrintButton";
import { date, money, phoneText } from "@/lib/format";
import { t } from "@/lib/messages";
import { ApiError, apiGet } from "@/lib/server-api";

type Props = { params: Promise<{ locale: string; number: string }>; searchParams: Promise<{ key?: string; n?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, number } = await params;
  return {
    title: isLocale(locale) ? t(locale, "receiptPageTitle", { number }) : number,
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

interface Invoice {
  number: string;
  kind: "INVOICE_RECEIPT" | "CREDIT_NOTE";
  issuedAt: string;
  data: {
    seller: { name: LocalizedText; legalName: string; companyNumber: string; address: { street?: string; building?: string; city?: string }; phone: string; email: string };
    buyer: { name: string; phone: string; email: string | null };
    order: string;
    lines: { sku: string | null; name: LocalizedText; variant: LocalizedText | null; quantity: number; unitMinor: number; discountMinor: number; totalMinor: number }[];
    subtotalMinor: number;
    discountMinor: number;
    deliveryMinor: number;
    codFeeMinor: number;
    giftWrapMinor: number;
    totalMinor: number;
    vatPercent: number;
    vatMinor: number;
    payments: { provider: string; amountMinor: number; cardLast4: string | null }[];
  };
}

/** The invoice-receipt (or credit note), laid out for printing or saving as PDF. */
export default async function ReceiptPage({ params, searchParams }: Props) {
  const { locale, number } = await params;
  if (!isLocale(locale) || !/^[A-Z]{2}-\d{4,9}$/.test(number)) notFound();
  const { key, n } = await searchParams;
  let list: Invoice[] = [];
  try {
    list = await apiGet<Invoice[]>(`/api/v1/orders/${number}/invoice`, { locale, session: true, query: { key: key?.slice(0, 64) } });
  } catch (e) {
    if (e instanceof ApiError && [401, 403, 404].includes(e.status)) notFound();
    throw e;
  }
  const inv = list.find((i) => i.number === n) ?? list[0];
  if (!inv) notFound();
  const d = inv.data;
  const s = d.seller;
  const txt = (v: LocalizedText | string | null) => (typeof v === "string" ? v : pickText(v, locale));
  const row = "flex justify-between gap-6 py-1";
  return (
    <div className="mx-auto max-w-3xl bg-white p-8 text-[#111] print:p-0">
      <div className="mb-6 flex items-start justify-between gap-6 print:hidden">
        <PrintButton label={t(locale, "printReceipt")} />
      </div>
      <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-[#111] pb-4">
        <div>
          <p className="text-2xl font-bold">{s.legalName || txt(s.name)}</p>
          {s.companyNumber && <p>{t(locale, "footerCompany", { name: s.legalName || txt(s.name), number: s.companyNumber })}</p>}
          <p>{[s.address?.street && `${s.address.street} ${s.address.building ?? ""}`.trim(), s.address?.city].filter(Boolean).join(", ")}</p>
          <p className="num">{[s.phone && phoneText(s.phone), s.email].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="text-end">
          <p className="text-xl font-bold">{inv.kind === "CREDIT_NOTE" ? "Credit note · חשבונית זיכוי · إشعار دائن" : `${t(locale, "invoice")} · חשבונית מס קבלה`}</p>
          <p className="num">{inv.number}</p>
          <p>{date(inv.issuedAt, locale)}</p>
          <p className="num">
            {t(locale, "orderNumber")} {d.order}
          </p>
        </div>
      </header>
      <section className="py-4">
        <p className="font-bold">{d.buyer.name}</p>
        <p className="num">{[d.buyer.phone && phoneText(d.buyer.phone), d.buyer.email].filter(Boolean).join(" · ")}</p>
      </section>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-[#111] text-start">
            <th className="py-2 text-start">{t(locale, "orderItems")}</th>
            <th className="py-2 text-center">{t(locale, "quantity")}</th>
            <th className="py-2 text-end">{t(locale, "total")}</th>
          </tr>
        </thead>
        <tbody>
          {d.lines.map((l, i) => (
            <tr key={i} className="border-b border-[#ddd]">
              <td className="py-2">
                {txt(l.name)}
                {l.variant && ` · ${txt(l.variant)}`}
                {l.sku && <span className="num block text-xs text-[#666]">{l.sku}</span>}
              </td>
              <td className="num py-2 text-center">
                {l.quantity} × {money(l.unitMinor, locale)}
              </td>
              <td className="num py-2 text-end">{money(l.totalMinor, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ms-auto mt-4 max-w-xs text-sm">
        <div className={row}>
          <dt>{t(locale, "subtotal")}</dt>
          <dd className="num">{money(d.subtotalMinor, locale)}</dd>
        </div>
        {d.discountMinor > 0 && (
          <div className={row}>
            <dt>{t(locale, "discount")}</dt>
            <dd className="num">−{money(d.discountMinor, locale)}</dd>
          </div>
        )}
        {d.deliveryMinor > 0 && (
          <div className={row}>
            <dt>{t(locale, "delivery")}</dt>
            <dd className="num">{money(d.deliveryMinor, locale)}</dd>
          </div>
        )}
        {d.codFeeMinor > 0 && (
          <div className={row}>
            <dt>{t(locale, "codFee")}</dt>
            <dd className="num">{money(d.codFeeMinor, locale)}</dd>
          </div>
        )}
        {d.giftWrapMinor > 0 && (
          <div className={row}>
            <dt>{t(locale, "giftWrap")}</dt>
            <dd className="num">{money(d.giftWrapMinor, locale)}</dd>
          </div>
        )}
        <div className={`${row} border-t-2 border-[#111] pt-2 text-base font-bold`}>
          <dt>{t(locale, "total")}</dt>
          <dd className="num">{money(d.totalMinor, locale)}</dd>
        </div>
        <div className={row}>
          <dt>VAT {d.vatPercent}%</dt>
          <dd className="num">{money(d.vatMinor, locale)}</dd>
        </div>
      </dl>
      {d.payments.length > 0 && (
        <p className="mt-6 text-sm">
          {t(locale, "orderPayment")}: {d.payments.map((p) => `${p.provider}${p.cardLast4 ? ` •••• ${p.cardLast4}` : ""} ${money(p.amountMinor, locale)}`).join(", ")}
        </p>
      )}
    </div>
  );
}
