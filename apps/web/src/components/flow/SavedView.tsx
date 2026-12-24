"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { href } from "@/lib/format";
import { useShop } from "@/lib/shop-state";
import { useSite } from "@/lib/site";
import type { ProductCard as Card } from "@/lib/types";
import { ProductCard } from "../catalog/ProductCard";

export function SavedView() {
  const { t, locale } = useSite();
  const saved = useShop((s) => s.saved);
  const [products, setProducts] = useState<Card[] | null>(null);
  useEffect(() => {
    api<{ products: Card[] }>("/wishlist", { locale })
      .then((r) => setProducts(r.products))
      .catch(() => setProducts([]));
  }, [locale]);
  if (!products) return <p className="text-muted">{t("loading")}</p>;
  const shown = products.filter((p) => saved.has(p.id));
  if (shown.length === 0)
    return (
      <div className="card dots grid place-items-center gap-4 px-6 py-16 text-center">
        <img src="/library/heart-balloon--red.webp" alt="" width={140} height={140} className="float-toy size-32 object-contain" />
        <p className="font-display text-2xl font-bold">{t("noSaved")}</p>
        <Link href={href(locale, "/products")} className="btn btn-primary">
          {t("continueShopping")}
        </Link>
      </div>
    );
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
      {shown.map((p) => (
        <li key={p.id} className="contents">
          <ProductCard product={p} locale={locale} />
        </li>
      ))}
    </ul>
  );
}
