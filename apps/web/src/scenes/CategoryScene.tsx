"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { ThemePreset } from "@toyverse/shared";
import type { Profile } from "@/three/capability";
import { AmbientParticles, BurstParticles, type BurstHandle, type ParticleKind } from "@/three/Particles";
import { GradientSky, Ground, SceneFog, SceneLights, StudioEnvironment } from "@/three/SceneKit";
import { ToyModel } from "@/three/ToyModel";

type V3 = [number, number, number];
type Look = ThemePreset["scene"];

type Motion =
  | { kind: "circle"; r: number; speed: number; phase?: number; y?: number }
  | { kind: "float"; amp: number; period: number; spin?: number }
  | { kind: "spin"; speed: number }
  | { kind: "bounce"; height: number; period: number }
  | { kind: "sway"; angle: number; period: number };

interface Prop {
  toy: string;
  variant?: string;
  at: V3;
  rot?: number;
  scale?: number;
  idle?: string;
  motion?: Motion;
  /** Left out on lighter profiles. */
  extra?: boolean;
}

interface WorldConfig {
  camera: { position: V3; target: V3; orbit?: number };
  ground?: string;
  inner?: { color: string; radius: number };
  radius: number;
  props: Prop[];
  particles?: { kind: ParticleKind; count: number; area: V3; center: V3; size: number; speed?: number };
  sky?: { top: string; bottom: string };
  ring?: { inner: number; outer: number; color: string };
  night?: boolean;
}

/**
 * The 8 category worlds. Each is a small diorama of its shelf's toys, moving the way those toys
 * move: cars race round a track, letter blocks float in the sky, the nursery breathes bubbles,
 * the robot lab glows, diggers dig and dinosaurs graze.
 */
export const WORLDS: Record<string, WorldConfig> = {
  "race-track": {
    camera: { position: [0, 0.55, 1.15], target: [0, 0.04, 0], orbit: 0.05 },
    radius: 1.4,
    ring: { inner: 0.42, outer: 0.62, color: "#4b4f63" },
    inner: { color: "#7fcf6e", radius: 0.42 },
    props: [
      // One speed for every car, a quarter lap apart: they chase each other but never touch.
      { toy: "racing-car", variant: "red", at: [0, 0, 0], idle: "drive", motion: { kind: "circle", r: 0.5, speed: 0.07 } },
      { toy: "racing-car", variant: "blue", at: [0, 0, 0], idle: "drive", motion: { kind: "circle", r: 0.55, speed: 0.07, phase: 0.25 } },
      { toy: "racing-car", variant: "yellow", at: [0, 0, 0], idle: "drive", motion: { kind: "circle", r: 0.5, speed: 0.07, phase: 0.5 }, extra: true },
      { toy: "city-car", variant: "coral", at: [0, 0, 0], idle: "drive", motion: { kind: "circle", r: 0.55, speed: 0.07, phase: 0.75 }, extra: true },
      { toy: "rc-truck", variant: "volt", at: [0.12, 0, 0.05], rot: -0.6, idle: "drive" },
      { toy: "dump-truck", variant: "classic", at: [-0.16, 0, -0.06], rot: 0.9 },
      { toy: "helicopter", variant: "rescue", at: [0, 0, 0], idle: "fly", motion: { kind: "circle", r: 0.3, speed: 0.03, y: 0.42 } },
      { toy: "toy-airplane", variant: "cherry", at: [0, 0, 0], idle: "fly", motion: { kind: "circle", r: 0.9, speed: -0.025, y: 0.62 }, extra: true },
      { toy: "bunting", variant: "rainbow", at: [0, 0.28, -0.72], scale: 1.1, extra: true },
    ],
    particles: { kind: "confetti", count: 50, area: [1.6, 0.8, 1.2], center: [0, 0.5, -0.2], size: 0.05, speed: 0.6 },
  },
  "learning-sky": {
    camera: { position: [0, 0.32, 0.95], target: [0, 0.18, 0], orbit: 0.06 },
    radius: 1.2,
    sky: { top: "#8fd3ff", bottom: "#fff6e0" },
    props: [
      { toy: "alphabet-block", variant: "arabic", at: [-0.22, 0.26, 0.05], motion: { kind: "float", amp: 0.03, period: 4, spin: 0.3 } },
      { toy: "alphabet-block", variant: "hebrew", at: [-0.08, 0.34, -0.1], motion: { kind: "float", amp: 0.04, period: 5, spin: -0.25 } },
      { toy: "alphabet-block", variant: "latin", at: [0.08, 0.28, 0.06], motion: { kind: "float", amp: 0.035, period: 4.6, spin: 0.2 } },
      { toy: "number-block", variant: "1234", at: [0.22, 0.36, -0.06], motion: { kind: "float", amp: 0.03, period: 3.8, spin: -0.35 } },
      { toy: "number-block", variant: "5678", at: [0.32, 0.22, 0.12], motion: { kind: "float", amp: 0.04, period: 5.4, spin: 0.3 }, extra: true },
      { toy: "alphabet-block", variant: "xyz", at: [-0.34, 0.4, -0.18], motion: { kind: "float", amp: 0.03, period: 6, spin: 0.15 }, extra: true },
      { toy: "board-game", variant: "classic", at: [0.02, 0, 0.02], rot: 0.3 },
      { toy: "activity-cube", variant: "classic", at: [-0.36, 0, -0.18], rot: 0.5 },
      { toy: "wooden-puzzle", variant: "rainbow", at: [0.24, 0, 0.18], rot: -0.4 },
      { toy: "cloud", variant: "white", at: [-0.5, 0.12, -0.5], scale: 1.2, motion: { kind: "float", amp: 0.02, period: 9 } },
      { toy: "cloud", variant: "white", at: [0.55, 0.18, -0.45], scale: 1.1, motion: { kind: "float", amp: 0.02, period: 11 }, extra: true },
      { toy: "star", variant: "gold", at: [0.0, 0.52, -0.3], motion: { kind: "spin", speed: 0.6 } },
    ],
    particles: { kind: "stars", count: 40, area: [1.6, 1, 1], center: [0, 0.4, -0.3], size: 0.06, speed: 0.3 },
  },
  "pastel-nursery": {
    camera: { position: [0, 0.4, 1.05], target: [0, 0.1, 0], orbit: 0.04 },
    radius: 1.2,
    ground: "#f6dfe8",
    inner: { color: "#fdf1e6", radius: 0.55 },
    sky: { top: "#cfe6ff", bottom: "#fff4f6" },
    props: [
      { toy: "stacking-rings", variant: "pastel", at: [-0.18, 0, 0.08], idle: "stack" },
      { toy: "bunny-plush", variant: "mint", at: [0.06, 0, -0.02], rot: -0.3, idle: "breathe" },
      { toy: "baby-rattle", variant: "pastel", at: [0.24, 0.08, 0.14], motion: { kind: "sway", angle: 0.4, period: 2.4 } },
      { toy: "pull-elephant", variant: "sky", at: [0, 0, 0], idle: "walk", motion: { kind: "circle", r: 0.34, speed: 0.03, phase: 0.2 } },
      { toy: "shape-sorter", variant: "classic", at: [0.3, 0, -0.22], rot: -0.6, extra: true },
      { toy: "rocking-horse", variant: "unicorn", at: [-0.42, 0, -0.32], rot: 0.6, scale: 0.6, idle: "rock" },
      { toy: "teddy-bear", variant: "rose", at: [0.4, 0, 0.05], rot: -0.9, idle: "breathe", extra: true },
      { toy: "rubber-duck", variant: "pink", at: [-0.04, 0, 0.26], idle: "bob" },
    ],
    particles: { kind: "bubbles", count: 45, area: [1.4, 1, 1], center: [0, 0.4, -0.1], size: 0.09, speed: 0.4 },
  },
  dollhouse: {
    camera: { position: [0, 0.55, 1.45], target: [0, 0.25, 0], orbit: 0.04 },
    radius: 1.5,
    ground: "#f3d6c7",
    inner: { color: "#fbe9de", radius: 0.7 },
    props: [
      { toy: "dollhouse", variant: "cottage", at: [-0.18, 0, -0.12], rot: 0.25, idle: "open-door" },
      { toy: "mini-kitchen", variant: "blush", at: [0.5, 0, -0.3], rot: -0.5, scale: 0.7, idle: "simmer" },
      { toy: "rag-doll", variant: "berry", at: [0.2, 0, 0.18], rot: -0.4, idle: "wave" },
      { toy: "rag-doll", variant: "sea", at: [-0.12, 0, 0.3], rot: 0.3, extra: true },
      { toy: "teddy-bear", variant: "snow", at: [0.42, 0, 0.22], rot: -0.8, idle: "breathe", extra: true },
      { toy: "heart-balloon", variant: "pink", at: [-0.5, 0.25, 0.0], scale: 0.7, motion: { kind: "float", amp: 0.03, period: 5 } },
      { toy: "heart-balloon", variant: "red", at: [0.7, 0.3, -0.05], scale: 0.6, motion: { kind: "float", amp: 0.035, period: 6 }, extra: true },
    ],
    particles: { kind: "petals", count: 40, area: [1.6, 1, 1], center: [0, 0.6, 0], size: 0.06, speed: 0.4 },
  },
  "robot-lab": {
    camera: { position: [0, 0.38, 1.0], target: [0, 0.12, 0], orbit: 0.05 },
    radius: 1.3,
    night: true,
    ground: "#2b2a4a",
    inner: { color: "#3a3866", radius: 0.5 },
    sky: { top: "#120f2e", bottom: "#3b2d6b" },
    props: [
      { toy: "toy-robot", variant: "silver", at: [-0.06, 0, 0.04], rot: 0.2, idle: "wave" },
      { toy: "toy-robot", variant: "tangerine", at: [0.26, 0, -0.12], rot: -0.5, idle: "antenna", extra: true },
      { toy: "rover-bot", variant: "ocean", at: [0, 0, 0], idle: "roll", motion: { kind: "circle", r: 0.3, speed: 0.05 } },
      { toy: "flying-saucer", variant: "lime", at: [0.12, 0.32, -0.2], idle: "hover", motion: { kind: "float", amp: 0.03, period: 4, spin: 0.4 } },
      { toy: "rocket", variant: "galaxy", at: [-0.32, 0, -0.2] },
      { toy: "star", variant: "silver", at: [-0.22, 0.3, -0.38], motion: { kind: "spin", speed: 0.5 }, extra: true },
      { toy: "star", variant: "gold", at: [0.4, 0.34, -0.42], motion: { kind: "spin", speed: -0.4 } },
    ],
    particles: { kind: "sparkles", count: 70, area: [1.8, 1.1, 1.2], center: [0, 0.5, -0.3], size: 0.05, speed: 0.2 },
  },
  playground: {
    camera: { position: [0, 0.6, 1.5], target: [0, 0.14, 0], orbit: 0.05 },
    radius: 1.6,
    ground: "#8fd17a",
    inner: { color: "#f3d79d", radius: 0.6 },
    props: [
      { toy: "play-slide", variant: "sunny", at: [-0.42, 0, -0.28], rot: 0.7, scale: 0.42 },
      { toy: "balance-bike", variant: "red", at: [0, 0, 0], idle: "ride", scale: 0.4, motion: { kind: "circle", r: 0.75, speed: 0.04 } },
      { toy: "kick-ball", variant: "stars", at: [0.18, 0, 0.12], motion: { kind: "bounce", height: 0.22, period: 1.4 } },
      { toy: "beach-ball", variant: "classic", at: [0.42, 0, -0.18], scale: 0.6, idle: "roll" },
      { toy: "spinning-top", variant: "stripes", at: [-0.05, 0, 0.22], motion: { kind: "spin", speed: 4 } },
      { toy: "sail-boat", variant: "sunset", at: [0.36, 0, 0.36], idle: "rock", extra: true },
      { toy: "lollipop-tree", variant: "spring", at: [-0.9, 0, -0.5], scale: 2 },
      { toy: "pine-tree", variant: "forest", at: [0.9, 0, -0.6], scale: 2.2, extra: true },
    ],
    particles: { kind: "confetti", count: 40, area: [2, 1, 1.4], center: [0, 0.7, -0.2], size: 0.06, speed: 0.5 },
  },
  construction: {
    camera: { position: [0, 0.5, 1.15], target: [0, 0.08, 0], orbit: 0.05 },
    radius: 1.4,
    ground: "#d9b77a",
    inner: { color: "#e9cf98", radius: 0.6 },
    props: [
      { toy: "excavator", variant: "yellow", at: [-0.2, 0, -0.05], rot: 0.8, idle: "dig" },
      { toy: "dump-truck", variant: "red", at: [0.18, 0, -0.12], rot: -0.6, idle: "tip" },
      { toy: "cement-mixer", variant: "classic", at: [0, 0, 0], idle: "mix", motion: { kind: "circle", r: 0.42, speed: 0.035 } },
      { toy: "building-brick", variant: "red", at: [0.12, 0, 0.2] },
      { toy: "building-brick", variant: "yellow", at: [0.12, 0.02, 0.2], rot: 0.2 },
      { toy: "building-brick", variant: "blue", at: [0.125, 0.04, 0.2], rot: -0.1 },
      { toy: "building-brick", variant: "green", at: [0.12, 0.06, 0.2], rot: 0.25, extra: true },
      { toy: "building-brick", variant: "white", at: [0.16, 0, 0.22], rot: 1.2, extra: true },
      { toy: "toy-castle", variant: "stone", at: [-0.5, 0, -0.45], rot: 0.6, scale: 0.8, extra: true },
    ],
    particles: { kind: "snow", count: 30, area: [1.4, 0.6, 1], center: [0, 0.3, 0], size: 0.03, speed: 0.2 },
  },
  jungle: {
    camera: { position: [0, 0.45, 1.25], target: [0, 0.12, 0], orbit: 0.04 },
    radius: 1.5,
    ground: "#6fbf5b",
    inner: { color: "#8fcf72", radius: 0.6 },
    sky: { top: "#9fe1d1", bottom: "#fff7d6" },
    props: [
      { toy: "dino-rex", variant: "ember", at: [-0.12, 0, 0.04], rot: 0.4, idle: "breathe" },
      { toy: "dino-longneck", variant: "moss", at: [0.3, 0, -0.18], rot: -0.9, idle: "graze" },
      { toy: "dino-tri", variant: "teal", at: [0.1, 0, 0.22], rot: -0.3, idle: "nod" },
      { toy: "dino-rex", variant: "lagoon", at: [-0.42, 0, -0.26], rot: 0.9, extra: true },
      { toy: "pine-tree", variant: "forest", at: [-0.6, 0, -0.5], scale: 2.4 },
      { toy: "lollipop-tree", variant: "spring", at: [0.62, 0, -0.52], scale: 2.6 },
      { toy: "pine-tree", variant: "forest", at: [0.85, 0, -0.1], scale: 2, extra: true },
      { toy: "lollipop-tree", variant: "autumn", at: [-0.85, 0, -0.05], scale: 2.2, extra: true },
      { toy: "rubber-duck", variant: "yellow", at: [0.42, 0, 0.3], idle: "bob", extra: true },
    ],
    particles: { kind: "petals", count: 35, area: [1.6, 1, 1.2], center: [0, 0.5, -0.2], size: 0.05, speed: 0.35 },
  },
};

function Moving({ motion, at, rot = 0, children }: { motion?: Motion; at: V3; rot?: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const seed = useMemo(() => Math.random() * 10, []);
  const reduced = useMemo(() => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((state) => {
    const o = g.current;
    if (!o || !motion || reduced) return;
    const t = state.clock.elapsedTime;
    if (motion.kind === "circle") {
      const a = ((motion.phase ?? 0) + t * motion.speed) * Math.PI * 2;
      o.position.set(Math.cos(a) * motion.r, motion.y ?? 0, Math.sin(a) * motion.r);
      // Facing along the direction of travel (toys face +z).
      o.rotation.y = Math.atan2(-Math.sin(a) * Math.sign(motion.speed), Math.cos(a) * Math.sign(motion.speed));
    } else if (motion.kind === "float") {
      o.position.set(at[0], at[1] + Math.sin(((t + seed) / motion.period) * Math.PI * 2) * motion.amp, at[2]);
      o.rotation.y = rot + t * (motion.spin ?? 0);
    } else if (motion.kind === "spin") {
      o.rotation.y = rot + t * motion.speed;
    } else if (motion.kind === "bounce") {
      const p = ((t + seed) % motion.period) / motion.period;
      o.position.set(at[0], at[1] + 4 * motion.height * p * (1 - p), at[2]);
      const squash = p < 0.06 || p > 0.94 ? 0.85 : 1;
      o.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    } else if (motion.kind === "sway") {
      o.rotation.z = Math.sin(((t + seed) / motion.period) * Math.PI * 2) * motion.angle;
    }
  });
  // Where a circling toy starts (and stays, for reduced motion).
  const start: V3 = motion?.kind === "circle" ? [Math.cos((motion.phase ?? 0) * Math.PI * 2) * motion.r, motion.y ?? 0, Math.sin((motion.phase ?? 0) * Math.PI * 2) * motion.r] : at;
  return (
    <group ref={g} position={start} rotation={[0, motion?.kind === "circle" ? 0 : rot, 0]}>
      {children}
    </group>
  );
}

/** A slow orbit around the scene with pointer parallax (or still, for reduced motion). */
function OrbitRig({ position, target, speed = 0.05 }: { position: V3; target: V3; speed?: number }) {
  const camera = useThree((s) => s.camera);
  const pointer = useRef({ x: 0, y: 0 });
  const base = useMemo(() => {
    const p = new THREE.Vector3(...position);
    const tg = new THREE.Vector3(...target);
    const off = p.clone().sub(tg);
    return { tg, radius: Math.hypot(off.x, off.z), height: off.y, angle: Math.atan2(off.x, off.z) };
  }, [position, target]);
  const reduced = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((state, dt) => {
    const pt = pointer.current;
    pt.x += (state.pointer.x - pt.x) * (1 - Math.exp(-3 * dt));
    pt.y += (state.pointer.y - pt.y) * (1 - Math.exp(-3 * dt));
    const a = base.angle + (reduced ? 0 : Math.sin(state.clock.elapsedTime * speed) * 0.45) + pt.x * 0.18;
    camera.position.set(base.tg.x + Math.sin(a) * base.radius, base.tg.y + base.height + pt.y * 0.06, base.tg.z + Math.cos(a) * base.radius);
    camera.lookAt(base.tg);
  });
  return null;
}

export function CategoryWorld({ scene, look, profile, palette }: { scene: string; look: Look; profile: Profile; palette: string[] }) {
  const world = WORLDS[scene] ?? WORLDS["race-track"]!;
  const burst = useRef<BurstHandle>(null);
  const shadows = profile.shadows === "soft";
  const detail = profile.detail === "high" ? "medium" : profile.detail;
  const props = world.props.filter((p) => !p.extra || profile.crowd >= 0.55);
  const sceneLook: Look = useMemo(
    () => ({
      ...look,
      ...(world.sky ? { skyTop: world.sky.top, skyBottom: world.sky.bottom, fog: world.sky.bottom } : {}),
      ...(world.ground ? { ground: world.ground } : {}),
      ...(world.night ? { sunIntensity: 1.1, hemiSky: "#6c63c9", hemiGround: "#1b1838", sun: "#b9b2ff" } : {}),
    }),
    [look, world],
  );
  return (
    <>
      <OrbitRig position={world.camera.position} target={world.camera.target} speed={world.camera.orbit} />
      <GradientSky look={sceneLook} radius={12} />
      <SceneFog look={sceneLook} near={world.radius * 1.6} far={world.radius * 6} />
      <StudioEnvironment intensity={world.night ? 0.35 : 0.5} />
      <SceneLights look={sceneLook} profile={profile} area={world.radius} sunAt={[1.4, 2.4, 1.2]} />
      <Ground look={sceneLook} profile={profile} radius={world.radius} />
      {world.inner && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.001} receiveShadow={shadows}>
          <circleGeometry args={[world.inner.radius, 64]} />
          <meshStandardMaterial color={world.inner.color} roughness={0.95} />
        </mesh>
      )}
      {world.ring && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.0015} receiveShadow={shadows}>
          <ringGeometry args={[world.ring.inner, world.ring.outer, 96]} />
          <meshStandardMaterial color={world.ring.color} roughness={0.9} />
        </mesh>
      )}
      {props.map((p, i) => (
        <Moving key={`${p.toy}-${i}`} motion={p.motion} at={p.at} rot={p.rot}>
          <ToyModel toyId={p.toy} variant={p.variant ?? null} detail={p.toy === "building-brick" || p.toy === "pine-tree" ? "low" : detail} scale={p.scale ?? 1} idleClip={p.idle ?? null} shadows={shadows} interactive onTap={(e) => burst.current?.burst(e.point, 60)} />
        </Moving>
      ))}
      {world.particles && profile.particles > 0.1 && (
        <AmbientParticles kind={world.particles.kind} palette={palette} count={Math.round(world.particles.count * profile.particles)} area={world.particles.area} center={world.particles.center} size={world.particles.size} speed={world.particles.speed} />
      )}
      <BurstParticles ref={burst} kind={world.night ? "stars" : "confetti"} palette={palette} budget={profile.particles} size={0.3} />
    </>
  );
}
