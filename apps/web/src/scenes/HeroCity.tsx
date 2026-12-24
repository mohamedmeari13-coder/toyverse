"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import type { ThemePreset } from "@toyverse/shared";
import { CinematicCamera } from "@/three/CinematicCamera";
import type { Profile } from "@/three/capability";
import { AmbientParticles, BurstParticles, type BurstHandle } from "@/three/Particles";
import { GradientSky, Ground, SceneFog, SceneLights, StudioEnvironment } from "@/three/SceneKit";
import { ToyModel, type ToyHandle } from "@/three/ToyModel";

type V3 = [number, number, number];
type Look = ThemePreset["scene"];

/*
 * The homepage's toy city, at real toy size (metres): a wooden train on an oval track, cars on a
 * ring road, little houses, trees and lamps, a Ferris wheel, and in the middle a teddy, a robot,
 * blocks, a dinosaur and a rocket on its pad. Clouds drift and balloons float above. The camera
 * flies through it as the visitor scrolls; near the end the rocket launches.
 */

const RAIL = new THREE.CatmullRomCurve3(
  Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 0.56, 0, Math.sin(a) * 0.38);
  }),
  true,
  "centripetal",
);
const ROAD_R = 0.9;

const CAMERA_PATH: V3[] = [
  [0, 0.95, 2.1],
  [0.95, 0.42, 1.05],
  [0.7, 0.2, 0.55],
  [-0.2, 0.18, 0.72],
  [-0.75, 0.32, 0.25],
  [-0.35, 0.5, 0.55],
];
const CAMERA_LOOK: V3[] = [
  [0, 0.08, 0],
  [0.25, 0.06, 0.15],
  [0.05, 0.05, 0],
  [-0.25, 0.08, -0.05],
  [-0.1, 0.18, -0.15],
  [-0.12, 0.42, -0.12],
];

/** Things that follow a closed path: the train and its wagons, and the cars on the ring road. */
function Follower({ curve, speed, offset, children }: { curve: THREE.Curve<THREE.Vector3>; speed: number; offset: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const s = useRef(offset);
  const p = useMemo(() => new THREE.Vector3(), []);
  const t = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    s.current = (s.current + speed * Math.min(dt, 0.05)) % 1;
    const u = (s.current + 1) % 1;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, t);
    if (!g.current) return;
    g.current.position.copy(p);
    g.current.rotation.y = Math.atan2(t.x, t.z);
  });
  return <group ref={g}>{children}</group>;
}

/** A point on the ground at a radius and an angle (degrees; negative is towards the back). */
function polar(r: number, deg: number): V3 {
  const a = (deg * Math.PI) / 180;
  return [Math.cos(a) * r, 0, Math.sin(a) * r];
}
/** The turn that makes a toy at polar(r, deg) face the middle of the town. */
function facing(r: number, deg: number) {
  const [x, , z] = polar(r, deg);
  return Math.atan2(-x, -z);
}

class Circle extends THREE.Curve<THREE.Vector3> {
  constructor(private r: number) {
    super();
  }
  override getPoint(t: number, target = new THREE.Vector3()) {
    const a = t * Math.PI * 2;
    return target.set(Math.cos(a) * this.r, 0, Math.sin(a) * this.r);
  }
}

/** Wooden rails: two thin rails along the oval and sleepers, the sleepers as one instanced mesh. */
function Track({ shadows }: { shadows: boolean }) {
  const sleepers = useRef<THREE.InstancedMesh>(null);
  const count = 64;
  const rails = useMemo(() => [-0.012, 0.012].map((side) => new THREE.TubeGeometry(new OffsetCurve(RAIL, side), 160, 0.0024, 6, true)), []);
  useMemo(() => {
    queueMicrotask(() => {
      const m = sleepers.current;
      if (!m) return;
      const o = new THREE.Object3D();
      const p = new THREE.Vector3();
      const t = new THREE.Vector3();
      for (let i = 0; i < count; i++) {
        RAIL.getPointAt(i / count, p);
        RAIL.getTangentAt(i / count, t);
        o.position.set(p.x, 0.002, p.z);
        o.rotation.set(0, Math.atan2(t.x, t.z), 0);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    });
  }, []);
  return (
    <group>
      <instancedMesh ref={sleepers} args={[undefined, undefined, count]} receiveShadow={shadows} castShadow={shadows}>
        <boxGeometry args={[0.04, 0.004, 0.009]} />
        <meshStandardMaterial color="#c98f55" roughness={0.8} />
      </instancedMesh>
      {rails.map((geo, i) => (
        <mesh key={i} geometry={geo} position-y={0.006} castShadow={shadows}>
          <meshStandardMaterial color="#a7703d" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

class OffsetCurve extends THREE.Curve<THREE.Vector3> {
  constructor(
    private base: THREE.Curve<THREE.Vector3>,
    private side: number,
  ) {
    super();
  }
  override getPoint(t: number, target = new THREE.Vector3()) {
    const p = this.base.getPointAt(t);
    const tan = this.base.getTangentAt(t);
    const normal = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    return target.copy(p).addScaledVector(normal, this.side);
  }
}

/** The ring road with a dashed centre line. */
function Road({ shadows }: { shadows: boolean }) {
  const dashes = useRef<THREE.InstancedMesh>(null);
  const n = 56;
  useMemo(() => {
    queueMicrotask(() => {
      const m = dashes.current;
      if (!m) return;
      const o = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        o.position.set(Math.cos(a) * ROAD_R, 0.0035, Math.sin(a) * ROAD_R);
        o.rotation.set(-Math.PI / 2, 0, -a);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    });
  }, []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.002} receiveShadow={shadows}>
        <ringGeometry args={[ROAD_R - 0.075, ROAD_R + 0.075, 96]} />
        <meshStandardMaterial color="#5d6175" roughness={0.9} />
      </mesh>
      <instancedMesh ref={dashes} args={[undefined, undefined, n]}>
        <planeGeometry args={[0.006, 0.04]} />
        <meshStandardMaterial color="#fff6dc" roughness={0.6} />
      </instancedMesh>
    </group>
  );
}

/** Drifting and bobbing for things in the sky. */
function Floating({ position, amplitude = 0.02, period = 4, drift = 0, children }: { position: V3; amplitude?: number; period?: number; drift?: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame((state) => {
    const t = state.clock.elapsedTime + seed;
    if (!g.current) return;
    g.current.position.set(position[0] + Math.sin(t * 0.13) * drift, position[1] + Math.sin((t / period) * Math.PI * 2) * amplitude, position[2] + Math.cos(t * 0.11) * drift * 0.5);
    g.current.rotation.z = Math.sin(t * 0.6) * 0.04;
  });
  return <group ref={g}>{children}</group>;
}

/** The rocket on its pad: it launches once when the visitor scrolls near the end, and lands back. */
function LaunchPad({ detail, shadows, progress, onLaunch }: { detail: Profile["detail"]; shadows: boolean; progress: RefObject<number>; onLaunch: (at: THREE.Vector3) => void }) {
  const rocket = useRef<ToyHandle>(null);
  const g = useRef<THREE.Group>(null);
  const state = useRef({ launched: false, y: 0, v: 0 });
  const base: V3 = [-0.14, 0, -0.12];
  useFrame((_, dt) => {
    const s = state.current;
    const d = Math.min(dt, 0.05);
    if (!s.launched && (progress.current ?? 0) > 0.82) {
      s.launched = true;
      s.v = 0.25;
      rocket.current?.play("launch", true);
      onLaunch(new THREE.Vector3(base[0], 0.05, base[2]));
    }
    if (s.launched && (progress.current ?? 0) < 0.6) s.launched = false;
    s.v += (s.launched ? 0.5 : -0.9) * d;
    s.y = Math.max(0, Math.min(1.2, s.y + s.v * d));
    if (s.y === 0) s.v = 0;
    if (g.current) g.current.position.y = s.y;
  });
  return (
    <group>
      <mesh position={[base[0], 0.004, base[2]]} receiveShadow={shadows}>
        <cylinderGeometry args={[0.07, 0.08, 0.008, 32]} />
        <meshStandardMaterial color="#e8e4f2" roughness={0.5} />
      </mesh>
      <group ref={g}>
        <ToyModel ref={rocket} toyId="rocket" detail={detail} position={base} shadows={shadows} interactive />
      </group>
    </group>
  );
}

export function HeroCity({ look, profile, trigger, palette }: { look: Look; profile: Profile; trigger: RefObject<HTMLElement | null>; palette: string[] }) {
  const detail = profile.detail === "high" ? "medium" : profile.detail;
  const shadows = profile.shadows === "soft";
  const crowd = profile.crowd;
  const burst = useRef<BurstHandle>(null);
  const progress = useRef(0);
  const road = useMemo(() => new Circle(ROAD_R - 0.035), []);
  const roadOuter = useMemo(() => new Circle(ROAD_R + 0.035), []);

  const pop = (at: THREE.Vector3 | V3) => burst.current?.burst(at, 70);
  const tap = (e: { point: THREE.Vector3 }) => pop(e.point);

  // Two bands of town: between the track and the road (r ≈ 0.7) and outside the road (r > 1.05).
  const houses = (
    [
      [0.7, -35, "peach"],
      [0.7, -60, "sky"],
      [0.7, -120, "lemon"],
      [0.7, -145, "mint"],
      [1.16, -20, "sky"],
      [1.16, -160, "peach"],
      [1.2, 12, "lemon"],
      [1.2, 168, "mint"],
    ] as const
  )
    .slice(0, Math.round(3 + 5 * crowd))
    .map(([r, deg, variant]) => ({ at: polar(r, deg), rot: facing(r, deg), variant }));
  const trees = (
    [
      [1.32, -50, "pine-tree", null, 1],
      [1.3, -130, "pine-tree", null, 1.1],
      [0.72, -8, "lollipop-tree", "spring", 1],
      [0.72, -172, "lollipop-tree", "autumn", 1],
      [1.42, -95, "lollipop-tree", "blossom", 1.2],
      [1.1, 40, "pine-tree", null, 0.9],
      [1.12, 140, "lollipop-tree", "spring", 1],
      [1.38, -5, "pine-tree", null, 1.2],
      [1.38, -175, "lollipop-tree", "blossom", 1],
      [0.7, -92, "pine-tree", null, 0.8],
    ] as const
  )
    .slice(0, Math.round(4 + 6 * crowd))
    .map(([r, deg, kind, variant, s]) => ({ at: polar(r, deg), kind, variant, s }));
  const lamps = [0, 60, 120, 180, 240, 300].slice(0, Math.round(2 + 4 * crowd)).map((deg) => polar(1.0, deg));
  const balloons = ([
    { at: [0.45, 0.62, -0.2], variant: "red" },
    { at: [0.52, 0.7, -0.28], variant: "yellow" },
    { at: [-0.55, 0.66, 0.05], variant: "blue" },
    { at: [-0.48, 0.74, -0.04], variant: "pink" },
    { at: [0.05, 0.82, -0.6], variant: "green" },
    { at: [0.12, 0.88, -0.66], variant: "violet" },
  ] satisfies { at: V3; variant: string }[]).slice(0, Math.round(2 + 4 * crowd));
  const clouds: V3[] = [
    [-0.9, 0.95, -0.9],
    [0.8, 1.05, -1.0],
    [0.1, 1.15, -1.3],
    [-0.4, 1.0, -1.1],
    [1.3, 0.9, -0.5],
  ].slice(0, Math.round(2 + 3 * crowd)) as V3[];

  return (
    <>
      <CinematicCamera path={CAMERA_PATH} look={CAMERA_LOOK} trigger={trigger} onProgress={(p) => (progress.current = p)} />
      <GradientSky look={look} sunAt={[3, 5, 2]} radius={14} />
      <SceneFog look={look} near={4.5} far={16} />
      <StudioEnvironment intensity={0.5} />
      <SceneLights look={look} profile={profile} area={1.4} sunAt={[1.6, 2.6, 1.2]} />
      <Ground look={look} profile={profile} radius={1.6} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.001} receiveShadow={shadows}>
        <ringGeometry args={[0, 0.5, 64]} />
        <meshStandardMaterial color={look.groundAlt} roughness={0.95} />
      </mesh>

      <Track shadows={shadows} />
      <Follower curve={RAIL} speed={0.045} offset={0}>
        <ToyModel toyId="train-engine" detail={detail} shadows={shadows} idleClip="drive" interactive onTap={tap} />
      </Follower>
      <Follower curve={RAIL} speed={0.045} offset={-0.075}>
        <ToyModel toyId="train-wagon" detail={detail} shadows={shadows} idleClip="drive" interactive onTap={tap} />
      </Follower>
      {crowd > 0.5 && (
        <Follower curve={RAIL} speed={0.045} offset={-0.145}>
          <ToyModel toyId="train-wagon" detail={detail} shadows={shadows} idleClip="drive" interactive onTap={tap} />
        </Follower>
      )}

      <Road shadows={shadows} />
      <Follower curve={road} speed={0.032} offset={0.1}>
        <ToyModel toyId="racing-car" variant="red" detail={detail} shadows={shadows} idleClip="drive" interactive onTap={tap} />
      </Follower>
      <Follower curve={road} speed={0.032} offset={0.45}>
        <ToyModel toyId="city-car" variant="sun" detail={detail} shadows={shadows} idleClip="drive" interactive onTap={tap} />
      </Follower>
      <Follower curve={roadOuter} speed={-0.026} offset={0.7}>
        <group rotation-y={Math.PI}>
          <ToyModel toyId="city-car" variant="teal" detail={detail} shadows={shadows} idleClip="drive" interactive onTap={tap} />
        </group>
      </Follower>
      {crowd > 0.5 && (
        <Follower curve={roadOuter} speed={-0.022} offset={0.25}>
          <group rotation-y={Math.PI}>
            <ToyModel toyId="rc-truck" detail={detail} shadows={shadows} idleClip="drive" interactive onTap={tap} />
          </group>
        </Follower>
      )}

      {houses.map((h, i) => (
        <ToyModel key={`h${i}`} toyId="toy-house" variant={h.variant} detail={detail === "medium" ? "medium" : "low"} position={h.at} rotation={[0, h.rot, 0]} shadows={shadows} interactive onTap={tap} />
      ))}
      {trees.map((tr, i) => (
        <ToyModel key={`t${i}`} toyId={tr.kind} variant={tr.variant} detail="low" position={tr.at} scale={tr.s} shadows={shadows} />
      ))}
      {lamps.map((at, i) => (
        <ToyModel key={`l${i}`} toyId="lamp-post" detail="low" position={at} shadows={shadows} />
      ))}
      <ToyModel toyId="shop-awning" detail={detail} position={polar(0.72, -90)} rotation={[0, facing(0.72, -90), 0]} shadows={shadows} interactive onTap={tap} />
      {crowd > 0.4 && <ToyModel toyId="ferris-wheel" detail={detail} position={polar(1.3, -72)} rotation={[0, facing(1.3, -72), 0]} idleClip="turn" shadows={shadows} interactive onTap={tap} />}

      {/* The play area in the middle of the track */}
      <ToyModel toyId="teddy-bear" variant="honey" detail={detail} position={[0.16, 0, 0.06]} rotation={[0, -0.5, 0]} idleClip="breathe" shadows={shadows} interactive onTap={tap} />
      <ToyModel toyId="toy-robot" detail={detail} position={[-0.02, 0, 0.14]} rotation={[0, 0.2, 0]} idleClip="antenna" shadows={shadows} interactive onTap={tap} />
      <ToyModel toyId="dino-rex" variant="leaf" detail={detail} position={[0.3, 0, -0.12]} rotation={[0, -1.1, 0]} idleClip="breathe" shadows={shadows} interactive onTap={tap} />
      <ToyModel toyId="alphabet-block" variant="latin" detail="low" position={[0.04, 0, -0.14]} rotation={[0, 0.4, 0]} shadows={shadows} interactive onTap={tap} />
      <ToyModel toyId="alphabet-block" variant="arabic" detail="low" position={[0.09, 0, -0.18]} rotation={[0, -0.3, 0]} shadows={shadows} interactive onTap={tap} />
      <ToyModel toyId="number-block" variant="1234" detail="low" position={[0.065, 0.05, -0.16]} rotation={[0, 0.9, 0]} shadows={shadows} interactive onTap={tap} />
      <ToyModel toyId="building-brick" variant="red" detail="low" position={[-0.3, 0, 0.12]} shadows={shadows} />
      <ToyModel toyId="building-brick" variant="yellow" detail="low" position={[-0.29, 0.02, 0.12]} rotation={[0, 0.3, 0]} shadows={shadows} />
      <ToyModel toyId="building-brick" variant="blue" detail="low" position={[-0.3, 0.04, 0.115]} rotation={[0, -0.2, 0]} shadows={shadows} />
      <LaunchPad detail={detail} shadows={shadows} progress={progress} onLaunch={(at) => burst.current?.burst(at, 120, { speed: 0.5, up: 0.8 })} />

      {/* The sky */}
      {clouds.map((at, i) => (
        <Floating key={`c${i}`} position={at} amplitude={0.015} period={9} drift={0.15}>
          <ToyModel toyId="cloud" variant={i % 2 ? "dusk" : "white"} detail="low" shadows={false} scale={1.4} />
        </Floating>
      ))}
      {balloons.map((b, i) => (
        <Floating key={`b${i}`} position={b.at} amplitude={0.03} period={4 + i * 0.4} drift={0.02}>
          <ToyModel toyId="balloon" variant={b.variant} detail="low" shadows={false} scale={0.45} interactive onTap={tap} />
        </Floating>
      ))}
      {crowd > 0.5 && (
        <Floating position={[-0.85, 0.75, -0.6]} amplitude={0.05} period={11} drift={0.25}>
          <ToyModel toyId="hot-air-balloon" detail="low" shadows={false} scale={1.2} interactive onTap={tap} />
        </Floating>
      )}

      {profile.particles > 0.2 && <AmbientParticles kind="sparkles" palette={palette} count={Math.round(60 * profile.particles)} area={[2.4, 1.2, 2.4]} center={[0, 0.6, 0]} size={0.06} speed={0.3} />}
      <BurstParticles ref={burst} kind="confetti" palette={palette} budget={profile.particles} size={0.3} />
    </>
  );
}
