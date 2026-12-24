"use client";

import { useId } from "react";
import { useSite } from "@/lib/site";
import { useQuality } from "@/three/quality";

/** The visitor's own 3D setting: automatic, off (pictures) or a fixed quality. Kept in this browser. */
export function QualityMenu() {
  const { t, settings } = useSite();
  const id = useId();
  const choice = useQuality((s) => s.choice);
  const choose = useQuality((s) => s.choose);
  const webgl = useQuality((s) => s.device?.webgl2 ?? true);
  if (settings.experiences.maxQuality === "off" || !webgl) return null;
  const options = [
    ["auto", t("qualityAuto")],
    ["off", t("qualityOff")],
    ["low", t("qualityLow")],
    ["medium", t("qualityMedium")],
    ["high", t("qualityHigh")],
    ["ultra", t("qualityUltra")],
  ] as const;
  return (
    <label htmlFor={id} className="flex items-center gap-2">
      <span>{t("quality")}</span>
      <select id={id} value={choice} onChange={(e) => choose(e.target.value as (typeof options)[number][0])} className="rounded-full bg-surface px-3 py-1.5 text-ink ring-1 ring-line">
        {options.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
