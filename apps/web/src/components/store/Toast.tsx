"use client";

import { useShop } from "@/lib/shop-state";

/** Short confirmations ("Added to your cart"), announced to screen readers. */
export function Toast() {
  const toast = useShop((s) => s.toast);
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
      {toast && (
        <p key={toast.id} className={`pop-in rounded-full px-5 py-3 font-semibold shadow-xl ${toast.tone === "error" ? "bg-accent text-accent-ink" : "bg-ink text-bg"}`}>
          {toast.text}
        </p>
      )}
    </div>
  );
}
