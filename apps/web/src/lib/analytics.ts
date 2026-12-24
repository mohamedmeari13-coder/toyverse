"use client";

/*
 * Cookie-free counters for the shop's reports (admin > Reports): page views, 3D use, frame rates
 * and Core Web Vitals measured in real visitors' browsers. Nothing identifies the visitor: each
 * event is a metric name, an optional short label (a page type, a quality name) and a number.
 * Events are batched and sent with sendBeacon when the page is hidden.
 */
type Metric = "model_open" | "ar_open" | "quality" | "webgl_fallback" | "scene_view" | "playground" | "fps" | "lcp" | "cls" | "inp" | "page_view";
interface Event {
  metric: Metric;
  dim?: string;
  value?: number;
}

let queue: Event[] = [];
let wired = false;

function flush() {
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.slice(0, 20) });
  queue = queue.slice(20);
  const blob = new Blob([body], { type: "application/json" });
  // sendBeacon cannot add the shop's header, so the API's analytics route accepts the same-origin beacon.
  if (!navigator.sendBeacon?.("/api/v1/analytics", blob)) void fetch("/api/v1/analytics", { method: "POST", body, headers: { "content-type": "application/json", "x-toyverse": "1" }, keepalive: true }).catch(() => undefined);
  if (queue.length) flush();
}

function wire() {
  if (wired || typeof window === "undefined") return;
  wired = true;
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  window.addEventListener("pagehide", flush);
}

export function track(metric: Metric, dim = "", value = 0) {
  wire();
  queue.push({ metric, dim: dim.slice(0, 80), value: Math.max(0, Math.min(100_000, Math.round(value))) });
  if (queue.length >= 20) flush();
}

export function reportScene(s: { fps?: number; quality?: string; scene?: string; fallback?: string }) {
  if (s.fps !== undefined) track("fps", s.quality ?? "", s.fps);
  if (s.quality) track("quality", s.quality);
  if (s.scene) track("scene_view", s.scene);
  if (s.fallback) track("webgl_fallback", s.fallback);
}

/**
 * Core Web Vitals, measured with the browser's own PerformanceObserver: LCP (ms), CLS (sent ×1000,
 * the report divides by 1000) and INP (the slowest interaction, ms). Sent once, when hidden.
 */
export function measureVitals(pageType: string) {
  wire();
  if (typeof PerformanceObserver === "undefined") return;
  let lcp = 0;
  let cls = 0;
  let sessionValue = 0;
  let sessionStart = 0;
  let last = 0;
  let inp = 0;
  const observe = (type: string, cb: (entries: PerformanceEntry[]) => void, extra: Record<string, unknown> = {}) => {
    try {
      const po = new PerformanceObserver((list) => cb(list.getEntries()));
      po.observe({ type, buffered: true, ...extra } as PerformanceObserverInit);
    } catch {
      /* not supported in this browser */
    }
  };
  observe("largest-contentful-paint", (entries) => {
    const e = entries.at(-1);
    if (e) lcp = e.startTime;
  });
  observe("layout-shift", (entries) => {
    for (const e of entries as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
      if (e.hadRecentInput) continue;
      // Session windows: shifts less than 1 s apart, at most 5 s long; CLS is the largest window.
      if (sessionValue && (e.startTime - last > 1000 || e.startTime - sessionStart > 5000)) sessionValue = 0;
      if (!sessionValue) sessionStart = e.startTime;
      sessionValue += e.value;
      last = e.startTime;
      cls = Math.max(cls, sessionValue);
    }
  });
  observe(
    "event",
    (entries) => {
      for (const e of entries as (PerformanceEntry & { interactionId?: number })[]) if (e.interactionId) inp = Math.max(inp, e.duration);
    },
    { durationThreshold: 40 },
  );
  track("page_view", pageType);
  let sent = false;
  const send = () => {
    if (sent || document.visibilityState !== "hidden") return;
    sent = true;
    if (lcp) track("lcp", pageType, lcp);
    track("cls", pageType, cls * 1000);
    if (inp) track("inp", pageType, inp);
    flush();
  };
  document.addEventListener("visibilitychange", send);
}
