"use client";

import { useState } from "react";
import { api } from "@/lib/client-api";
import { href, money } from "@/lib/format";
import { useSite } from "@/lib/site";

export function SandboxPay({ id, amountMinor, status, orderNumber }: { id: string; amountMinor: number; status: string; orderNumber: string | null }) {
  const { t, locale } = useSite();
  const [busy, setBusy] = useState(false);
  const finish = async (outcome: "captured" | "failed") => {
    setBusy(true);
    const r = await api<{ status: string; orderNumber: string | null }>(`/payments/sandbox/${id}`, { method: "POST", body: { outcome }, locale });
    const n = r.orderNumber ?? orderNumber;
    location.assign(`${href(locale, "/checkout/complete")}?order=${encodeURIComponent(n ?? "")}${outcome === "failed" ? "&failed=1" : ""}`);
  };
  return (
    <div className="space-y-4">
      <p className="num font-display text-4xl font-extrabold">{money(amountMinor, locale)}</p>
      {orderNumber && <p className="num text-sm text-muted">{orderNumber}</p>}
      {status !== "PENDING" && status !== "INITIATED" ? (
        <p className="font-semibold">{status}</p>
      ) : (
        <div className="flex justify-center gap-3">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => finish("captured")}>
            {t("sandboxApprove")}
          </button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => finish("failed")}>
            {t("sandboxDecline")}
          </button>
        </div>
      )}
    </div>
  );
}
