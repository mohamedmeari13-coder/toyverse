"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { measureVitals, reportScene } from "@/lib/analytics";
import { useSite } from "@/lib/site";
import { useShop } from "@/lib/shop-state";
import { useQuality } from "@/three/quality";

/** Once per visit: detect the device's 3D ability, load the cart and saved toys, and start measuring. */
export function QualityBoot({ limit }: { limit: "off" | "low" | "medium" | "high" | "ultra"; nonce?: string }) {
  const { locale } = useSite();
  const init = useQuality((s) => s.init);
  const load = useShop((s) => s.load);
  const path = usePathname();

  useEffect(() => {
    init(limit);
    const q = useQuality.getState();
    const effective = q.effective();
    reportScene({ quality: effective });
    if (effective === "off") reportScene({ fallback: !q.device?.webgl2 ? "no-webgl2" : q.device.reducedMotion ? "reduced-motion" : q.device.saveData ? "save-data" : q.device.software ? "software" : limit === "off" ? "shop-off" : "other" });
  }, [init, limit]);

  useEffect(() => {
    void load(locale);
  }, [load, locale]);

  useEffect(() => {
    const kind = path.split("/")[2] ?? "home";
    measureVitals(["p", "c", "checkout", "cart", "gift-finder", "playground", "search", "products"].includes(kind) ? kind : kind ? "page" : "home");
    // Measured once per full page load; client navigations are cheap and are not re-measured.
  }, []);

  return null;
}
