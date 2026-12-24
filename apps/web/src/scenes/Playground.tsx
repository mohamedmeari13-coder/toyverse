"use client";

import { OrbitControls } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { BallCollider, CuboidCollider, Physics, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { ThemePreset } from "@toyverse/shared";
import type { Profile } from "@/three/capability";
import { BurstParticles, type BurstHandle } from "@/three/Particles";
import { GradientSky, SceneLights, StudioEnvironment } from "@/three/SceneKit";
import { ToyModel } from "@/three/ToyModel";

type V3 = [number, number, number];

export interface PlaygroundHandle {
  dropBall(): void;
  buildTower(): void;
  reset(): void;
}

/** Toy blocks at play size (15 cm), kick balls (20 cm) and rubber ducks. */
const BLOCK = 0.15;
const BLOCK_SCALE = BLOCK / 0.05;
const BALL_R = 0.1;
const BALL_SCALE = (BALL_R * 2) / 0.22;
const DUCK_SCALE = 1.6;
const BLOCK_TOYS: [string, string][] = [
  ["alphabet-block", "arabic"],
  ["alphabet-block", "latin"],
  ["alphabet-block", "hebrew"],
  ["number-block", "1234"],
  ["number-block", "5678"],
  ["alphabet-block", "xyz"],
];

interface Body {
  key: number;
  kind: "block" | "ball" | "duck";
  at: V3;
  rot?: number;
  vel?: V3;
  toy: [string, string];
}

let nextKey = 1;

function tower(levels: number): Body[] {
  // A column of 2 × 2 blocks per level: stable until something hits it.
  const out: Body[] = [];
  const gap = BLOCK / 2 + 0.002;
  for (let l = 0; l < levels; l++) {
    let i = 0;
    for (const x of [-gap, gap])
      for (const z of [-gap, gap]) out.push({ key: nextKey++, kind: "block", at: [x, BLOCK / 2 + l * (BLOCK + 0.001), z], rot: ((l + i) % 4) * (Math.PI / 2), toy: BLOCK_TOYS[(l * 4 + i++) % BLOCK_TOYS.length]! });
  }
  return out;
}

function Toy({ body, shadows, onPoke }: { body: Body; shadows: boolean; onPoke: (e: ThreeEvent<MouseEvent>, rb: RapierRigidBody | null) => void }) {
  const rb = useRef<RapierRigidBody>(null);
  const poke = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onPoke(e, rb.current);
  };
  if (body.kind === "ball")
    return (
      <RigidBody ref={rb} colliders={false} position={body.at} linearVelocity={body.vel} restitution={0.7} friction={0.6} linearDamping={0.15} angularDamping={0.3} ccd>
        <BallCollider args={[BALL_R]} />
        <ToyModel toyId={body.toy[0]} variant={body.toy[1]} detail="low" position={[0, -BALL_R, 0]} scale={BALL_SCALE} shadows={shadows} interactive onTap={poke} />
      </RigidBody>
    );
  if (body.kind === "duck") {
    const h = [0.095 * DUCK_SCALE * 0.5, 0.1 * DUCK_SCALE * 0.5, 0.103 * DUCK_SCALE * 0.5] as const;
    return (
      <RigidBody ref={rb} colliders={false} position={body.at} rotation={[0, body.rot ?? 0, 0]} linearVelocity={body.vel} restitution={0.35} friction={0.7}>
        <CuboidCollider args={[h[0], h[1], h[2]]} />
        <ToyModel toyId="rubber-duck" variant={body.toy[1]} detail="low" position={[0, -h[1], 0]} scale={DUCK_SCALE} shadows={shadows} interactive onTap={poke} />
      </RigidBody>
    );
  }
  const half = BLOCK / 2;
  return (
    <RigidBody ref={rb} colliders={false} position={body.at} rotation={[0, body.rot ?? 0, 0]} restitution={0.15} friction={0.9} angularDamping={0.2}>
      <CuboidCollider args={[half, half, half]} />
      <ToyModel toyId={body.toy[0]} variant={body.toy[1]} detail="low" position={[0, -half, 0]} scale={BLOCK_SCALE} shadows={shadows} interactive onTap={poke} />
    </RigidBody>
  );
}

/**
 * The physics playground: a play mat with a block tower. Tap the floor to throw a ball there,
 * tap a toy to push it. Body count follows the quality profile; the oldest balls make room.
 */
export const Playground = forwardRef<PlaygroundHandle, { look: ThemePreset["scene"]; profile: Profile; palette: string[]; onPlay: () => void }>(function Playground({ look, profile, palette, onPlay }, ref) {
  const shadows = profile.shadows === "soft";
  const limit = Math.max(20, profile.physicsBodies);
  const levels = profile.physicsBodies >= 60 ? 6 : profile.physicsBodies >= 36 ? 5 : 4; // 16–24 blocks
  const [bodies, setBodies] = useState<Body[]>(() => tower(levels));
  const [round, setRound] = useState(0);
  const burst = useRef<BurstHandle>(null);
  const played = useRef(false);

  const play = useCallback(() => {
    if (!played.current) {
      played.current = true;
      onPlay();
    }
  }, [onPlay]);

  const add = useCallback(
    (b: Body) =>
      setBodies((list) => {
        const next = [...list, b];
        // Over the limit: drop the oldest ball or duck (the tower stays).
        while (next.length > limit) {
          const i = next.findIndex((x) => x.kind !== "block");
          if (i < 0) break;
          next.splice(i, 1);
        }
        return next;
      }),
    [limit],
  );

  const throwAt = useCallback(
    (target: THREE.Vector3) => {
      play();
      const from = new THREE.Vector3(target.x * 0.4, 1.1, 1.1);
      const flight = 0.6;
      const vel = new THREE.Vector3((target.x - from.x) / flight, (target.y + BALL_R - from.y + 0.5 * 9.81 * flight * flight) / flight, (target.z - from.z) / flight);
      const duck = Math.random() < 0.25;
      add(duck ? { key: nextKey++, kind: "duck", at: from.toArray() as V3, vel: vel.toArray() as V3, rot: Math.random() * 6, toy: ["rubber-duck", ["yellow", "pink", "blue"][Math.floor(Math.random() * 3)]!] } : { key: nextKey++, kind: "ball", at: from.toArray() as V3, vel: vel.toArray() as V3, toy: ["kick-ball", Math.random() < 0.5 ? "stars" : "berry"] });
    },
    [add, play],
  );

  useImperativeHandle(ref, () => ({
    dropBall: () => throwAt(new THREE.Vector3((Math.random() - 0.5) * 0.1, BLOCK * levels * 0.6, (Math.random() - 0.5) * 0.1)),
    buildTower: () => {
      play();
      setBodies((list) => [...list.filter((b) => b.kind !== "block"), ...tower(levels)]);
    },
    reset: () => {
      setBodies(tower(levels));
      setRound((r) => r + 1);
    },
  }));

  const onFloor = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; // that was a drag to look around
    e.stopPropagation();
    throwAt(e.point);
  };

  const onPoke = (e: ThreeEvent<MouseEvent>, rb: RapierRigidBody | null) => {
    if (!rb || e.delta > 6) return;
    play();
    const dir = e.point.clone().sub(e.camera.position).setY(0).normalize();
    const m = rb.mass();
    rb.applyImpulse({ x: dir.x * m * 2.2, y: m * 1.6, z: dir.z * m * 2.2 }, true);
    rb.applyTorqueImpulse({ x: (Math.random() - 0.5) * m * 0.02, y: (Math.random() - 0.5) * m * 0.02, z: (Math.random() - 0.5) * m * 0.02 }, true);
    burst.current?.burst(e.point, 24, { speed: 0.35, up: 0.4 });
  };

  const mat = useMemo(() => new THREE.Color(look.ground), [look.ground]);
  return (
    <>
      <GradientSky look={look} radius={14} />
      <StudioEnvironment intensity={0.6} />
      <SceneLights look={look} profile={profile} area={2.2} sunAt={[1.6, 3.2, 1.8]} />
      <OrbitControls makeDefault target={[0, 0.3, 0]} enablePan={false} minDistance={0.9} maxDistance={3.2} maxPolarAngle={Math.PI * 0.47} enableDamping />
      <Physics key={round} gravity={[0, -9.81, 0]} timeStep={1 / 60}>
        {/* The play mat and its low walls */}
        <RigidBody type="fixed" colliders={false} friction={0.9}>
          <CuboidCollider args={[2.2, 0.05, 2.2]} position={[0, -0.05, 0]} />
          <CuboidCollider args={[2.2, 0.3, 0.05]} position={[0, 0.3, -2.2]} />
          <CuboidCollider args={[2.2, 0.3, 0.05]} position={[0, 0.3, 2.2]} />
          <CuboidCollider args={[0.05, 0.3, 2.2]} position={[-2.2, 0.3, 0]} />
          <CuboidCollider args={[0.05, 0.3, 2.2]} position={[2.2, 0.3, 0]} />
        </RigidBody>
        {bodies.map((b) => (
          <Toy key={b.key} body={b} shadows={shadows} onPoke={onPoke} />
        ))}
      </Physics>
      <mesh rotation-x={-Math.PI / 2} receiveShadow={shadows} onClick={onFloor}>
        <circleGeometry args={[2.2, 64]} />
        <meshStandardMaterial color={mat} roughness={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.002} receiveShadow={shadows} onClick={onFloor}>
        <ringGeometry args={[0.55, 0.62, 64]} />
        <meshStandardMaterial color={palette[0] ?? "#ffc83d"} roughness={0.9} />
      </mesh>
      <BurstParticles ref={burst} kind="stars" palette={palette} budget={profile.particles} size={0.2} />
    </>
  );
});
