"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { reportScene } from "@/lib/analytics";
import { useQuality } from "./quality";

/**
 * PerformanceManager: watches the real frame rate. It first trades pixels for speed (the drawing
 * resolution moves between 1 and the profile's highest ratio), then, if frames stay slow, steps
 * the whole quality profile down; on a fast device it tries one step up per visit.
 */
export function PerformanceManager({ maxDpr }: { maxDpr: number }) {
  const gl = useThree((s) => s.gl);
  const setDpr = useThree((s) => s.setDpr);
  const stepDown = useQuality((s) => s.stepDown);
  const stepUp = useQuality((s) => s.stepUp);
  const window_ = useRef({ frames: 0, time: 0, slow: 0, fast: 0, warm: 0, dpr: Math.min(maxDpr, window.devicePixelRatio || 1) });
  const samples = useRef<number[]>([]);

  useEffect(() => {
    window_.current.dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
    setDpr(window_.current.dpr);
  }, [maxDpr, setDpr]);

  // Send the median frame rate once, when the visitor leaves the page (for the shop's 3D report).
  useEffect(() => {
    const send = () => {
      const s = [...samples.current].sort((a, b) => a - b);
      if (s.length >= 3) reportScene({ fps: Math.round(s[Math.floor(s.length / 2)]!) });
      samples.current = [];
    };
    const onHide = () => document.visibilityState === "hidden" && send();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      send();
    };
  }, [gl]);

  useFrame((_, delta) => {
    const w = window_.current;
    // Ignore long gaps (tab switch, a paused scene starting again).
    if (delta > 0.25) return;
    w.frames++;
    w.time += delta;
    if (w.time < 1.5) return;
    const fps = w.frames / w.time;
    w.frames = 0;
    w.time = 0;
    // The first seconds include model uploads and shader compiles: do not judge them.
    if (++w.warm <= 2) return;
    samples.current.push(fps);
    if (fps < 45) {
      w.fast = 0;
      if (w.dpr > 1.01) {
        w.dpr = Math.max(1, w.dpr - 0.25);
        setDpr(w.dpr);
      } else if (++w.slow >= 2) {
        w.slow = 0;
        stepDown();
      }
    } else if (fps > 58) {
      w.slow = 0;
      if (w.dpr < maxDpr - 0.01) {
        w.dpr = Math.min(maxDpr, w.dpr + 0.25);
        setDpr(w.dpr);
      } else if (++w.fast >= 6) {
        w.fast = 0;
        stepUp();
      }
    } else {
      w.slow = 0;
      w.fast = 0;
    }
  });

  return null;
}
