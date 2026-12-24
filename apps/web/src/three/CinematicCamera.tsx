"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

type V3 = [number, number, number];

/**
 * CinematicCamera: the camera rides along a Catmull-Rom spline as the visitor scrolls through a
 * section (GSAP ScrollTrigger, scrubbed and smoothed), looking along a second spline; the pointer
 * adds a little parallax. With reduced motion the camera stays at the first point.
 */
export function CinematicCamera({ path, look, trigger, parallax = 0.25, smoothing = 4, onProgress }: { path: V3[]; look: V3[]; trigger: RefObject<HTMLElement | null>; parallax?: number; smoothing?: number; onProgress?: (p: number) => void }) {
  const camera = useThree((s) => s.camera);
  const curves = useMemo(
    () => ({ pos: new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, "centripetal"), at: new THREE.CatmullRomCurve3(look.map((p) => new THREE.Vector3(...p)), false, "centripetal") }),
    [path, look],
  );
  const target = useRef(0);
  const current = useRef(0);
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const reduced = useRef(false);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), []);

  useEffect(() => {
    reduced.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let kill: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled || !trigger.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const st = ScrollTrigger.create({
        trigger: trigger.current,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          target.current = self.progress;
          onProgress?.(self.progress);
        },
      });
      target.current = st.progress;
      kill = () => st.kill();
    })();
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelled = true;
      kill?.();
      window.removeEventListener("pointermove", onMove);
    };
  }, [trigger, onProgress]);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const goal = reduced.current ? 0 : target.current;
    current.current += (goal - current.current) * (1 - Math.exp(-smoothing * d));
    const pt = pointer.current;
    pt.sx += (pt.x - pt.sx) * (1 - Math.exp(-3 * d));
    pt.sy += (pt.y - pt.sy) * (1 - Math.exp(-3 * d));
    const t = THREE.MathUtils.clamp(current.current, 0, 1);
    curves.pos.getPointAt(t, tmp.p);
    curves.at.getPointAt(t, tmp.l);
    if (!reduced.current && parallax) {
      tmp.right.subVectors(tmp.l, tmp.p).cross(tmp.up).normalize();
      tmp.p.addScaledVector(tmp.right, pt.sx * parallax).addScaledVector(tmp.up, -pt.sy * parallax * 0.6);
    }
    camera.position.copy(tmp.p);
    camera.lookAt(tmp.l);
  });

  return null;
}
