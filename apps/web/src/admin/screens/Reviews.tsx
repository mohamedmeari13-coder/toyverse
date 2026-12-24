"use client";

import { useState } from "react";
import { dateTime } from "@/lib/format";
import { adminApi } from "../api";
import { useAdmin } from "../context";
import { Badge, Empty, Loaded, PageHeader, useData, useSubmit } from "../ui";

interface Review {
  id: string;
  name: string;
  rating: number;
  title: string | null;
  body: string | null;
  locale: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  verified: boolean;
  createdAt: string;
  product: { slug: string; name: string };
}

export function Reviews() {
  const { t, locale } = useAdmin();
  const [status, setStatus] = useState<Review["status"]>("PENDING");
  const q = useData<Review[]>(`/admin/reviews?status=${status}`);
  const { busy, run } = useSubmit();

  async function decide(r: Review, next: "APPROVED" | "REJECTED") {
    const ok = await run(() => adminApi(`/admin/reviews/${r.id}`, { method: "PATCH", body: { status: next } }), next === "APPROVED" ? "reviewApproved" : "reviewRejected");
    if (ok !== undefined) void q.reload();
  }

  return (
    <>
      <PageHeader title={t("navReviews")} subtitle={t("reviewsIntro")} />
      <div className="mb-4 flex w-fit gap-1 rounded-full bg-surface p-1 shadow-[inset_0_0_0_1.5px_var(--c-line)]" role="group" aria-label={t("status")}>
        {(["PENDING", "APPROVED", "REJECTED"] as const).map((s) => (
          <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={`rounded-full px-4 py-2 text-sm font-semibold ${status === s ? "bg-primary text-primary-ink" : "text-muted hover:text-ink"}`}>
            {t(s === "PENDING" ? "rvPending" : s === "APPROVED" ? "rvApproved" : "rvRejected")}
          </button>
        ))}
      </div>
      <Loaded q={q}>
        {(list) =>
          list.length === 0 ? (
            <Empty>{status === "PENDING" ? t("noReviewsWaiting") : t("nothingYet")}</Empty>
          ) : (
            <ul className="space-y-3">
              {list.map((r) => (
                <li key={r.id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <a href={`/${locale}/p/${r.product.slug}`} target="_blank" rel="noopener" className="text-sm font-semibold text-primary underline">
                        {r.product.name}
                      </a>
                      <p className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="text-lg tracking-wider text-[#d97706]" aria-label={t("starsN", { n: r.rating })}>
                          {"★".repeat(r.rating)}
                          <span className="text-line">{"★".repeat(5 - r.rating)}</span>
                        </span>
                        <span className="font-semibold">{r.name}</span>
                        {r.verified && <Badge tone="good">{t("verifiedBuyer")}</Badge>}
                        <span className="text-sm text-muted">{dateTime(r.createdAt, locale)}</span>
                      </p>
                    </div>
                    {status !== "APPROVED" && (
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => decide(r, "APPROVED")}>
                          {t("approve")}
                        </button>
                        {status === "PENDING" && (
                          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => decide(r, "REJECTED")}>
                            {t("reject")}
                          </button>
                        )}
                      </div>
                    )}
                    {status === "APPROVED" && (
                      <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => decide(r, "REJECTED")}>
                        {t("hideReview")}
                      </button>
                    )}
                  </div>
                  {r.title && (
                    <p className="mt-3 font-bold" dir="auto">
                      {r.title}
                    </p>
                  )}
                  {r.body && (
                    <p className="mt-1 whitespace-pre-line text-ink/90" dir="auto">
                      {r.body}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}
