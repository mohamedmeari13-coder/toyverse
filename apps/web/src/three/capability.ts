/**
 * DeviceCapabilityDetector: what this browser and device can draw, and the quality to start at.
 * The guess is only a starting point: PerformanceManager then watches real frame times and steps
 * down (or once up). Nothing here is sent anywhere except the chosen quality name in analytics.
 */
export type Quality = "off" | "low" | "medium" | "high" | "ultra";
export const QUALITY_ORDER: Quality[] = ["off", "low", "medium", "high", "ultra"];

export interface DeviceInfo {
  webgl2: boolean;
  gpu: string | null;
  software: boolean;
  maxTextureSize: number;
  cores: number;
  memoryGb: number | null;
  touch: boolean;
  phoneSized: boolean;
  dpr: number;
  reducedMotion: boolean;
  saveData: boolean;
}

export interface Profile {
  /** Highest device pixel ratio drawn (the adaptive ratio moves between 1 and this). */
  maxDpr: number;
  shadows: "soft" | "contact" | "none";
  shadowMapSize: number;
  /** Bloom and anti-aliasing after the render. */
  post: "bloom+smaa" | "bloom" | "none";
  /** Share of the particles a scene asks for. */
  particles: number;
  /** Which model files: medium shows the light files, high the detailed ones. */
  detail: "low" | "medium" | "high";
  antialias: boolean;
  /** How many props a scene adds beyond its main toys. */
  crowd: number;
  physicsBodies: number;
}

export const PROFILES: Record<Exclude<Quality, "off">, Profile> = {
  ultra: { maxDpr: 2, shadows: "soft", shadowMapSize: 2048, post: "bloom+smaa", particles: 1, detail: "high", antialias: false, crowd: 1, physicsBodies: 90 },
  high: { maxDpr: 1.5, shadows: "soft", shadowMapSize: 1024, post: "bloom", particles: 0.7, detail: "high", antialias: true, crowd: 0.8, physicsBodies: 60 },
  medium: { maxDpr: 1.25, shadows: "contact", shadowMapSize: 512, post: "none", particles: 0.4, detail: "medium", antialias: true, crowd: 0.55, physicsBodies: 36 },
  low: { maxDpr: 1, shadows: "none", shadowMapSize: 256, post: "none", particles: 0.15, detail: "low", antialias: false, crowd: 0.3, physicsBodies: 18 },
};

let cached: DeviceInfo | null = null;

export function detectDevice(): DeviceInfo {
  if (cached) return cached;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  let webgl2 = false;
  let gpu: string | null = null;
  let maxTextureSize = 0;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false });
    if (gl) {
      webgl2 = true;
      maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "") || null;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    webgl2 = false;
  }
  const g = (gpu ?? "").toLowerCase();
  const touch = matchMedia("(pointer: coarse)").matches || nav.maxTouchPoints > 0;
  cached = {
    webgl2,
    gpu,
    software: /swiftshader|llvmpipe|softpipe|basic render|microsoft basic|software/.test(g),
    maxTextureSize,
    cores: nav.hardwareConcurrency || 4,
    memoryGb: typeof nav.deviceMemory === "number" ? nav.deviceMemory : null,
    touch,
    phoneSized: Math.min(screen.width, screen.height) < 600,
    dpr: window.devicePixelRatio || 1,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    saveData: Boolean(nav.connection?.saveData),
  };
  return cached;
}

/**
 * The quality to start at. "off" means pictures only: no WebGL 2, a software renderer, or the
 * visitor asked for less (reduced motion, data saver); they can still switch 3D on themselves.
 */
export function startingQuality(d: DeviceInfo): Quality {
  if (!d.webgl2 || d.software || d.maxTextureSize < 4096) return "off";
  if (d.saveData || d.reducedMotion) return "off";
  const g = (d.gpu ?? "").toLowerCase();
  const memory = d.memoryGb ?? 4;
  if (d.phoneSized || (d.touch && Math.min(screen.width, screen.height) < 900)) {
    if (d.cores >= 8 && memory >= 6 && /apple|adreno \(tm\) 7|adreno \(tm\) 8|mali-g7[1-9]|mali-g[89]|immortalis|xclipse/.test(g)) return "medium";
    return d.cores >= 6 && memory >= 4 ? "medium" : "low";
  }
  if (/nvidia|geforce|rtx|radeon rx|radeon pro|apple m[1-9]|apple gpu/.test(g)) return "ultra";
  if (/intel|uhd|iris|radeon\(tm\) graphics|vega/.test(g)) return d.cores >= 8 ? "high" : "medium";
  return d.cores >= 8 ? "high" : "medium";
}

export const lowerQuality = (q: Quality): Quality => QUALITY_ORDER[Math.max(0, QUALITY_ORDER.indexOf(q) - 1)]!;
export const higherQuality = (q: Quality): Quality => QUALITY_ORDER[Math.min(QUALITY_ORDER.length - 1, QUALITY_ORDER.indexOf(q) + 1)]!;
export const minQuality = (a: Quality, b: Quality): Quality => (QUALITY_ORDER.indexOf(a) <= QUALITY_ORDER.indexOf(b) ? a : b);
