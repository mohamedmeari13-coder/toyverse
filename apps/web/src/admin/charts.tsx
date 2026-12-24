"use client";

import { useId, useState } from "react";
import { useAdmin } from "./context";

export interface Bar {
  key: string;
  /** Shown under the bar (when there is room) and in the tooltip. */
  label: string;
  value: number;
}

/** Up to 4 round steps for the value axis, from 0. */
function ticks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) out.push(v);
  if (out[out.length - 1]! < max) out.push(out[out.length - 1]! + step);
  return out;
}

/**
 * One series over time or by category, as columns: thin bars (24px at most) with a rounded top,
 * a hairline grid, a tooltip on hover and keyboard focus, and the same numbers as a table.
 */
export function ColumnChart({ data, format, title, height = 200, labelEvery }: { data: Bar[]; format: (v: number) => string; title: string; height?: number; labelEvery?: number }) {
  const { t } = useAdmin();
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const axis = ticks(max);
  const top = axis[axis.length - 1] || 1;
  const every = labelEvery ?? Math.max(1, Math.ceil(data.length / 7));
  const h = hover !== null ? data[hover] : null;

  return (
    <figure className="m-0" aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} className="sr-only">
        {title}
      </figcaption>
      <div className="flex gap-2">
        {/* Value axis */}
        <div className="relative w-14 shrink-0 text-end text-[0.7rem] text-muted" style={{ height }} aria-hidden>
          {axis.map((v) => (
            <span key={v} className="num absolute end-0" style={{ bottom: `${(v / top) * 100}%`, transform: "translateY(50%)" }}>
              {format(v)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="relative" style={{ height }}>
            {axis.map((v) => (
              <div key={v} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(v / top) * 100}%` }} aria-hidden />
            ))}
            <div className="absolute inset-0 flex items-end gap-[2px]" onPointerLeave={() => setHover(null)}>
              {data.map((d, i) => (
                <button
                  key={d.key}
                  type="button"
                  className="group relative flex h-full min-w-0 flex-1 cursor-default items-end justify-center focus-visible:outline-none"
                  aria-label={`${d.label}: ${format(d.value)}`}
                  onPointerEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                >
                  <span
                    className={`block w-full max-w-6 rounded-t-[4px] transition-[filter] ${hover === i ? "brightness-110" : ""} group-focus-visible:ring-2 group-focus-visible:ring-ink`}
                    style={{ height: `${(d.value / top) * 100}%`, minHeight: d.value > 0 ? 2 : 0, background: "var(--c-primary)" }}
                  />
                </button>
              ))}
            </div>
            {h && hover !== null && (
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-ink px-3 py-1.5 text-center text-bg shadow-lg rtl:translate-x-1/2"
                style={{ insetInlineStart: `${((hover + 0.5) / data.length) * 100}%`, bottom: `calc(${(h.value / top) * 100}% + 8px)` }}
                aria-hidden
              >
                <strong className="block whitespace-nowrap text-sm">{format(h.value)}</strong>
                <span className="block whitespace-nowrap text-xs opacity-80">{h.label}</span>
              </div>
            )}
          </div>
          {/* Category axis: only some labels, so they never collide */}
          <div className="mt-1.5 flex gap-[2px] text-[0.7rem] text-muted" aria-hidden>
            {data.map((d, i) => (
              <span key={d.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">
                {i % every === 0 ? d.label : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-muted">{t("asTable")}</summary>
        <table className="atable mt-2">
          <thead>
            <tr>
              <th scope="col">{t("date")}</th>
              <th scope="col" className="text-end">
                {title}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}>
                <td>{d.label}</td>
                <td className="num text-end">{format(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Ranked amounts as horizontal bars with the number beside each (best sellers, categories…). */
export function BarList({ rows, format, max }: { rows: { key: string; label: string; value: number; sub?: string }[]; format: (v: number) => string; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-semibold">{r.label}</span>
            <span className="num shrink-0 text-muted">
              {format(r.value)}
              {r.sub ? ` · ${r.sub}` : ""}
            </span>
          </div>
          <div className="h-2 rounded-full bg-surface-2" aria-hidden>
            <div className="h-2 rounded-full" style={{ width: `${Math.min(100, Math.max(1, (r.value / top) * 100))}%`, background: "var(--c-primary)" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
