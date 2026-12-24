"use client";

import { useEffect } from "react";

/** Remembers the last toys looked at, in this browser only (no cookie, nothing sent). */
export function RememberViewed({ id }: { id: string }) {
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem("tv_viewed") ?? "[]") as string[];
      localStorage.setItem("tv_viewed", JSON.stringify([id, ...list.filter((x) => x !== id)].slice(0, 12)));
    } catch {
      /* storage blocked: nothing to remember */
    }
  }, [id]);
  return null;
}
