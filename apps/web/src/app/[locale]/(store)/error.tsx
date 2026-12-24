"use client";

import { useEffect } from "react";
import { useSite } from "@/lib/site";

export default function StoreError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useSite();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container-page grid place-items-center py-20 text-center">
      <img src="/library/toy-robot--silver.webp" alt="" width={180} height={180} className="size-40 object-contain" />
      <h1 className="mt-4 font-display text-3xl font-extrabold">{t("errorTitle")}</h1>
      <p className="mt-2 text-muted">{t("errorGeneric")}</p>
      {error.digest && <p className="num mt-1 text-xs text-muted">{error.digest}</p>}
      <button type="button" onClick={reset} className="btn btn-primary mt-6">
        {t("tryAgain")}
      </button>
    </div>
  );
}
