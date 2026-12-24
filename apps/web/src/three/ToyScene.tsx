"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { useSite } from "@/lib/site";
import { assets } from "./assets";
import { PROFILES, type Profile, type Quality } from "./capability";
import { PerformanceManager } from "./PerformanceManager";
import { useEffectiveQuality } from "./quality";

const Effects = lazy(() => import("./Effects"));

export interface SceneProps {
  /** What the scene shows, for screen readers (the canvas itself is a picture). */
  label: string;
  /** Shown when 3D is off, before the scene has drawn, and if anything fails: pictures, never a blank box. */
  fallback: ReactNode;
  className?: string;
  camera?: { position: [number, number, number]; fov?: number; near?: number; far?: number };
  /** Bloom glow (lights, stars) when the quality allows it. */
  glow?: boolean;
  /** The quality this scene needs at least; below it, the pictures stay. */
  minQuality?: Exclude<Quality, "off">;
  /** Start straight away (product viewer after a tap) instead of when near the screen and idle. */
  eager?: boolean;
  /** Offer a stop button (scenes that move by themselves for more than 5 seconds must). */
  pausable?: boolean;
  children: (ctx: { quality: Exclude<Quality, "off">; profile: Profile }) => ReactNode;
  onState?: (state: "pictures" | "loading" | "running" | "failed") => void;
}

const ORDER: Quality[] = ["off", "low", "medium", "high", "ultra"];

/**
 * ToyScene: the canvas every 3D experience runs in. It mounts late (near the viewport, browser
 * idle) so the page is readable and clickable first; draws only while visible; recovers from a
 * lost WebGL context; and falls back to pictures on any failure.
 */
export function ToyScene({ label, fallback, className, camera, glow, minQuality = "low", eager, pausable = true, children, onState }: SceneProps) {
  const { t } = useSite();
  const quality = useEffectiveQuality();
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [generation, setGeneration] = useState(0);

  const enough = quality !== "off" && ORDER.indexOf(quality) >= ORDER.indexOf(minQuality);
  const run = enough && !failed && near;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let idle = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        const on = Boolean(entry?.isIntersecting);
        setVisible(on);
        if (on && !near) {
          if (eager) setNear(true);
          else if ("requestIdleCallback" in window) idle = requestIdleCallback(() => setNear(true), { timeout: 2500 });
          else idle = (window as Window).setTimeout(() => setNear(true), 600);
        }
      },
      { rootMargin: "240px 0px" },
    );
    io.observe(el);
    const onVis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      if ("cancelIdleCallback" in window) cancelIdleCallback(idle);
      clearTimeout(idle);
    };
  }, [eager, near]);

  useEffect(() => {
    onState?.(!enough ? "pictures" : failed ? "failed" : drawn ? "running" : "loading");
  }, [enough, failed, drawn, onState]);

  const profile = enough ? PROFILES[quality as Exclude<Quality, "off">] : PROFILES.low;
  const showCanvas = run;
  const animate = visible && !hidden && !paused;

  return (
    // The drawn scene is one labelled picture (role="img"); the pictures shown instead of it, and the
    // pause button, stay ordinary content beside it, so no control is hidden inside an image.
    <div ref={host} className={`overflow-hidden ${className?.includes("absolute") ? "" : "relative"} ${className ?? ""}`}>
      <div className={`absolute inset-0 transition-opacity duration-700 ${drawn && showCanvas ? "pointer-events-none opacity-0" : "opacity-100"}`} aria-hidden={drawn && showCanvas}>
        {fallback}
      </div>
      {showCanvas && (
        <div role="img" aria-label={label} className="absolute inset-0">
          <SceneBoundary onError={() => setFailed(true)}>
            <Canvas
              key={generation}
              className={`!absolute inset-0 transition-opacity duration-700 ${drawn ? "opacity-100" : "opacity-0"}`}
              dpr={[1, profile.maxDpr]}
              shadows={profile.shadows === "soft" ? "soft" : false}
              frameloop={animate ? "always" : "never"}
              gl={{ antialias: profile.antialias, powerPreference: "high-performance", alpha: true, stencil: false }}
              camera={{ position: camera?.position ?? [0, 1.2, 4], fov: camera?.fov ?? 40, near: camera?.near ?? 0.05, far: camera?.far ?? 200 }}
              onCreated={({ gl }) => {
                assets.attach(gl);
                gl.outputColorSpace = THREE.SRGBColorSpace;
                // Khronos PBR Neutral: the toys keep the colours of the real product (ACES would grey them).
                gl.toneMapping = THREE.NeutralToneMapping;
                gl.toneMappingExposure = 1;
                const canvas = gl.domElement;
                canvas.setAttribute("aria-hidden", "true");
                canvas.addEventListener("webglcontextlost", (e) => {
                  e.preventDefault();
                  setDrawn(false);
                });
                canvas.addEventListener("webglcontextrestored", () => setGeneration((g) => g + 1));
              }}
            >
              <PerformanceManager maxDpr={profile.maxDpr} />
              <FirstFrame onDrawn={() => setDrawn(true)} />
              <Suspense fallback={null}>
                {children({ quality: quality as Exclude<Quality, "off">, profile })}
                {glow && profile.post !== "none" && <Effects smaa={profile.post === "bloom+smaa"} />}
              </Suspense>
            </Canvas>
          </SceneBoundary>
        </div>
      )}
      {showCanvas && !drawn && (
        <p className="pointer-events-none absolute bottom-3 start-3 rounded-full bg-surface/85 px-3 py-1 text-xs font-semibold text-muted shadow-sm">{t("loading3d")}</p>
      )}
      {showCanvas && pausable && drawn && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="absolute bottom-3 end-3 z-10 grid size-10 place-items-center rounded-full bg-surface/90 text-ink shadow-md ring-1 ring-line backdrop-blur hover:bg-surface focus-visible:outline-3 focus-visible:outline-primary"
          aria-label={paused ? t("start3d") : t("stop3d")}
          aria-pressed={paused}
        >
          {paused ? (
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true"><path fill="currentColor" d="M7 5h4v14H7zm6 0h4v14h-4z" /></svg>
          )}
        </button>
      )}
    </div>
  );
}

/** Reports the first drawn frame, so the pictures fade out only once there is something to see. */
function FirstFrame({ onDrawn }: { onDrawn: () => void }) {
  const gl = useThree((s) => s.gl);
  const done = useRef(false);
  useEffect(() => {
    let frames = 0;
    let raf = 0;
    const tick = () => {
      // Two frames after mount: models that were ready have been added and drawn.
      if (++frames >= 3 && gl.info.render.frame > 1 && !done.current) {
        done.current = true;
        onDrawn();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [gl, onDrawn]);
  return null;
}

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    console.warn("3D scene stopped, showing pictures instead:", error);
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
