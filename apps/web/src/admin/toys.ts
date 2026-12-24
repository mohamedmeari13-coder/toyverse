"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { LocalizedText } from "@toyverse/shared";

export interface LibraryToy {
  id: string;
  name: LocalizedText;
  group: string;
  heightCm: number;
  sizeCm: [number, number, number];
  clips: string[];
  parts: { name: string; explode?: [number, number, number] }[];
  variants: Record<string, { file: string; name: LocalizedText }>;
}

let cache: Promise<Record<string, LibraryToy>> | null = null;

/** The 3D toy library (public/models/index.json), loaded once per visit. */
export function useToyLibrary() {
  const [toys, setToys] = useState<Record<string, LibraryToy> | null>(null);
  useEffect(() => {
    cache ??= fetch("/models/index.json").then((r) => r.json() as Promise<Record<string, LibraryToy>>);
    cache.then(setToys).catch(() => {
      cache = null;
    });
  }, []);
  return toys;
}

export const posterOf = (toyId: string | null | undefined, variant?: string | null, toys?: Record<string, LibraryToy> | null) => {
  if (!toyId) return null;
  const v = variant || (toys?.[toyId] ? Object.keys(toys[toyId]!.variants)[0] : null);
  return v ? `/library/${toyId}--${v}.webp` : null;
};

/** Filters kept in the address, so a filtered list can be shared, reloaded and linked to. */
export function useQueryState() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const get = useCallback((k: string) => params.get(k) ?? "", [params]);
  const set = useCallback(
    (patch: Record<string, string | number | null | undefined>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined || v === "") next.delete(k);
        else next.set(k, String(v));
      }
      if (!("page" in patch)) next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
    },
    [params, router, path],
  );
  return { get, set, query: params.toString() };
}
