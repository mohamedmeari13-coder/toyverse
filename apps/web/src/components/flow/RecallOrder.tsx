"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { href } from "@/lib/format";
import { orderKey } from "@/lib/orders-local";
import { useSite } from "@/lib/site";

/**
 * On an order's page opened without its key: if this browser placed (or looked up) the order, it
 * still has the key, so the page opens as usual. Otherwise nothing happens and the visitor can use
 * the tracking form.
 */
export function RecallOrder({ number }: { number: string }) {
  const { locale } = useSite();
  const router = useRouter();
  useEffect(() => {
    const key = orderKey(number);
    if (key) router.replace(`${href(locale, `/orders/${number}`)}?key=${encodeURIComponent(key)}`);
  }, [number, locale, router]);
  return null;
}
