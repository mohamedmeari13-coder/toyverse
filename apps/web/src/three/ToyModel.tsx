"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { assets } from "./assets";

export interface ToyHandle {
  /** Play one of the toy's clips (wave, drive, launch…); once = play through one time and stop. */
  play(clip?: string, once?: boolean): void;
  /** A little hop with squash and stretch, for taps. */
  hop(strength?: number): void;
  object(): THREE.Object3D | null;
  clips(): string[];
}

export interface ToyModelProps {
  toyId?: string | null;
  variant?: string | null;
  /** An uploaded GLB instead of a library toy. */
  url?: string | null;
  detail: "low" | "medium" | "high";
  /** Show the light file first, then swap in the detailed one (product pages). */
  progressive?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  /** A clip that loops while the toy is shown (drive for cars, breathe for plush). */
  idleClip?: string | null;
  speed?: number;
  /** 0 = assembled, 1 = fully taken apart (parts with an exploded-view direction). */
  explode?: number;
  shadows?: boolean;
  /** React to hover and taps (scale spring, hop, clip). */
  interactive?: boolean;
  onTap?: (e: ThreeEvent<MouseEvent>) => void;
  onReady?: (info: { object: THREE.Object3D; size: THREE.Vector3; clips: string[]; parts: number }) => void;
}

interface Part {
  node: THREE.Object3D;
  base: THREE.Vector3;
  dir: THREE.Vector3;
}

/**
 * ToyModel: one toy from the 3D library (or an uploaded GLB). It loads through the AssetManager,
 * plays the toy's own animation clips with an AnimationMixer, moves parts apart for the exploded
 * view, and answers hover and taps with springs.
 */
export const ToyModel = forwardRef<ToyHandle, ToyModelProps>(function ToyModel(
  { toyId, variant, url, detail, progressive, position, rotation, scale = 1, idleClip, speed = 1, explode = 0, shadows = true, interactive, onTap, onReady },
  ref,
) {
  const [object, setObject] = useState<THREE.Object3D | null>(null);
  const [clips, setClips] = useState<THREE.AnimationClip[]>([]);
  const group = useRef<THREE.Group>(null);
  const mixer = useRef<THREE.AnimationMixer | null>(null);
  const parts = useRef<Part[]>([]);
  const explodeNow = useRef(0);
  const spring = useRef({ s: 1, v: 0, target: 1, hopY: 0, hopV: 0 });
  const ready = useRef(onReady);
  ready.current = onReady;

  // Load: the light file first when asked, then the requested detail.
  useEffect(() => {
    let alive = true;
    const urls: string[] = [];
    void (async () => {
      if (url) urls.push(url);
      else if (toyId) {
        if (progressive && detail === "high") {
          const light = await assets.toyUrl(toyId, variant ?? null, "medium");
          if (light) urls.push(light);
        }
        const main = await assets.toyUrl(toyId, variant ?? null, detail);
        if (main && !urls.includes(main)) urls.push(main);
      }
      for (const u of urls) {
        try {
          const { scene, animations } = await assets.instance(u);
          if (!alive) return;
          scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) {
              m.castShadow = shadows;
              m.receiveShadow = shadows;
            }
          });
          setObject(scene);
          setClips(animations);
        } catch (e) {
          // A missing detailed file keeps the light one; a missing only file is a real failure.
          if (u === urls[0] && urls.length === 1) throw e;
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [toyId, variant, url, detail, progressive, shadows]);

  // A new object: new mixer, the exploded-view parts, the idle clip, and its size for the caller.
  useEffect(() => {
    if (!object) return;
    const m = new THREE.AnimationMixer(object);
    mixer.current = m;
    parts.current = [];
    object.traverse((o) => {
      const dir = o.userData?.explode as [number, number, number] | undefined;
      if (Array.isArray(dir) && dir.length === 3) parts.current.push({ node: o, base: o.position.clone(), dir: new THREE.Vector3(...dir) });
    });
    if (idleClip) {
      const clip = clips.find((c) => c.name === idleClip);
      if (clip) m.clipAction(clip).play();
    }
    const box = new THREE.Box3().setFromObject(object);
    ready.current?.({ object, size: box.getSize(new THREE.Vector3()), clips: clips.map((c) => c.name), parts: parts.current.length });
    return () => {
      m.stopAllAction();
      m.uncacheRoot(object);
      mixer.current = null;
    };
  }, [object, clips, idleClip]);

  useImperativeHandle(
    ref,
    () => ({
      play(name, once = true) {
        const m = mixer.current;
        if (!m) return;
        const clip = (name && clips.find((c) => c.name === name)) || clips.find((c) => c.name !== idleClip) || clips[0];
        if (!clip) return;
        const action = m.clipAction(clip);
        action.reset();
        action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
        action.clampWhenFinished = false;
        action.play();
      },
      hop(strength = 1) {
        spring.current.hopV = 2.6 * strength;
        spring.current.v -= 3.5 * strength;
      },
      object: () => object,
      clips: () => clips.map((c) => c.name),
    }),
    [clips, idleClip, object],
  );

  useFrame((_, dt) => {
    const d = Math.min(dt, 1 / 20);
    mixer.current?.update(d * speed);
    // Exploded view: ease towards the asked amount.
    if (parts.current.length) {
      explodeNow.current += (explode - explodeNow.current) * (1 - Math.exp(-8 * d));
      const k = explodeNow.current;
      for (const p of parts.current) p.node.position.copy(p.base).addScaledVector(p.dir, k);
    }
    const g = group.current;
    if (!g) return;
    // Scale spring (hover) and hop (tap): a damped spring and a small jump with gravity.
    const s = spring.current;
    const accel = 170 * (s.target - s.s) - 14 * s.v;
    s.v += accel * d;
    s.s += s.v * d;
    if (s.hopV !== 0 || s.hopY > 0) {
      s.hopV -= 9.8 * d;
      s.hopY = Math.max(0, s.hopY + s.hopV * d * 0.12);
      if (s.hopY === 0 && s.hopV < 0) s.hopV = 0;
    }
    const squash = 1 + Math.max(-0.12, Math.min(0.12, -s.v * 0.02));
    g.scale.set(scale * s.s / Math.sqrt(squash), scale * s.s * squash, scale * s.s / Math.sqrt(squash));
    g.position.y = (position?.[1] ?? 0) + s.hopY;
  });

  const handlers = useMemo(
    () =>
      interactive
        ? {
            onPointerOver: (e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              spring.current.target = 1.07;
              document.body.style.cursor = "pointer";
            },
            onPointerOut: () => {
              spring.current.target = 1;
              document.body.style.cursor = "";
            },
            onClick: (e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation();
              spring.current.hopV = 2.6;
              spring.current.v -= 3.5;
              const m = mixer.current;
              const clip = clips.find((c) => c.name !== idleClip) ?? clips[0];
              if (m && clip) {
                const a = m.clipAction(clip);
                a.reset().setLoop(THREE.LoopOnce, 1).play();
              }
              onTap?.(e);
            },
          }
        : {},
    [interactive, clips, idleClip, onTap],
  );

  useEffect(() => () => void (document.body.style.cursor = ""), []);

  return (
    <group ref={group} position={position} rotation={rotation} {...handlers}>
      {object && <primitive object={object} />}
    </group>
  );
});
