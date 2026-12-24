"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import * as THREE from "three";

/**
 * ParticleEngine: confetti, stars, bubbles, sparkles, petals or snow, all moved on the GPU in one
 * draw call per system. Bursts are written into a ring buffer (no allocation per burst); ambient
 * systems loop for ever from their seeds.
 */
export type ParticleKind = "confetti" | "stars" | "bubbles" | "sparkles" | "petals" | "snow";
const KIND_ID: Record<ParticleKind, number> = { confetti: 0, stars: 1, bubbles: 2, sparkles: 3, petals: 4, snow: 5 };

export interface BurstHandle {
  burst(origin: THREE.Vector3 | [number, number, number], count?: number, opts?: { speed?: number; up?: number }): void;
}

const vertex = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aVel;
  attribute float aBirth;
  attribute float aLife;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  uniform float uTime;
  uniform float uGravity;
  uniform float uLoop;
  uniform float uScale;
  uniform vec3 uArea;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;
  varying float vAge;
  void main() {
    float age;
    vec3 p;
    if (uLoop > 0.5) {
      // Ambient: each particle loops through its life, rising or falling across the area.
      age = mod(uTime * (0.6 + aSeed * 0.8) + aSeed * aLife, aLife);
      p = aStart + aVel * age;
      p.x += sin(uTime * 0.7 + aSeed * 31.0) * 0.18 * uArea.x * 0.1;
      p.z += cos(uTime * 0.5 + aSeed * 17.0) * 0.18 * uArea.z * 0.1;
      p.y = mod(p.y + uArea.y * 0.5, uArea.y) - uArea.y * 0.5 + aStart.y * 0.0;
    } else {
      age = uTime - aBirth;
      p = aStart + aVel * age + vec3(0.0, -0.5 * uGravity * age * age, 0.0);
      p.x += sin(age * 6.0 + aSeed * 40.0) * 0.03 * age;
    }
    float t = age / aLife;
    vAlpha = (t >= 0.0 && t <= 1.0) ? smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.65, 1.0, t)) : 0.0;
    vColor = aColor;
    vSeed = aSeed;
    vAge = age;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = vAlpha > 0.0 ? aSize * uScale / max(0.1, -mv.z) : 0.0;
  }
`;

const fragment = /* glsl */ `
  uniform int uKind;
  uniform float uTime;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;
  varying float vAge;
  float star(vec2 p, float r, float inner) {
    float a = atan(p.y, p.x) + 1.5708;
    float seg = 6.28318 / 5.0;
    float k = abs(mod(a, seg) - seg * 0.5) / (seg * 0.5);
    float rr = mix(inner, r, k);
    return step(length(p), rr);
  }
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float a = 0.0;
    vec3 col = vColor;
    if (uKind == 0 || uKind == 4) {
      // Confetti and petals: a turning, tumbling flake.
      float ang = vSeed * 6.28 + vAge * (3.0 + vSeed * 4.0);
      mat2 r = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
      vec2 q = r * uv;
      float flip = abs(cos(vAge * 5.0 + vSeed * 9.0));
      q.y /= max(0.15, flip);
      if (uKind == 0) a = step(abs(q.x), 0.32) * step(abs(q.y), 0.18);
      else a = smoothstep(0.42, 0.36, length(q * vec2(1.0, 1.7)));
      col *= 0.75 + 0.25 * flip;
    } else if (uKind == 1) {
      a = star(uv * vec2(1.0, -1.0), 0.48, 0.2);
      col += 0.25;
    } else if (uKind == 2) {
      float d = length(uv);
      a = smoothstep(0.5, 0.44, d) * (0.25 + smoothstep(0.32, 0.46, d) * 0.75);
      a += smoothstep(0.12, 0.0, length(uv - vec2(-0.16, -0.16))) * 0.9;
      col = mix(col, vec3(1.0), 0.55);
    } else if (uKind == 3) {
      float d = length(uv);
      a = smoothstep(0.5, 0.0, d) * 0.6 + (smoothstep(0.06, 0.0, abs(uv.x)) + smoothstep(0.06, 0.0, abs(uv.y))) * smoothstep(0.5, 0.1, d);
      col += 0.4;
    } else {
      a = smoothstep(0.5, 0.3, length(uv));
      col = vec3(1.0);
    }
    a *= vAlpha;
    if (a < 0.02) discard;
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`;

function makeGeometry(max: number) {
  const g = new THREE.BufferGeometry();
  const f = (n: number) => new THREE.BufferAttribute(new Float32Array(max * n), n);
  g.setAttribute("position", f(3));
  g.setAttribute("aStart", f(3));
  g.setAttribute("aVel", f(3));
  g.setAttribute("aBirth", f(1));
  g.setAttribute("aLife", f(1));
  g.setAttribute("aColor", f(3));
  g.setAttribute("aSize", f(1));
  g.setAttribute("aSeed", f(1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  (g.getAttribute("aBirth").array as Float32Array).fill(-1e4);
  return g;
}

function material(kind: ParticleKind, loop: boolean, area: [number, number, number]) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: kind === "sparkles" ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uGravity: { value: kind === "bubbles" ? -0.6 : kind === "snow" || kind === "petals" ? 0.4 : 3.2 },
      uLoop: { value: loop ? 1 : 0 },
      uScale: { value: 300 },
      uKind: { value: KIND_ID[kind] },
      uArea: { value: new THREE.Vector3(...area) },
    },
  });
}

/** One-off bursts (a toy tapped, a gift opened). Give it a ref and call burst(). */
export const BurstParticles = forwardRef<BurstHandle, { kind?: ParticleKind; palette: string[]; max?: number; budget?: number; size?: number }>(function BurstParticles(
  { kind = "confetti", palette, max = 600, budget = 1, size = 1 },
  ref,
) {
  const dpr = useThree((s) => s.viewport.dpr);
  const geometry = useMemo(() => makeGeometry(max), [max]);
  const mat = useMemo(() => material(kind, false, [1, 1, 1]), [kind]);
  const cursor = useRef(0);
  const time = useRef(0);
  const colors = useMemo(() => palette.map((c) => new THREE.Color(c)), [palette]);

  useImperativeHandle(
    ref,
    () => ({
      burst(origin, count = 60, opts = {}) {
        const o = origin instanceof THREE.Vector3 ? origin : new THREE.Vector3(...origin);
        const n = Math.max(4, Math.round(count * budget));
        const at = (name: string) => geometry.getAttribute(name) as THREE.BufferAttribute;
        const [start, vel, birth, life, color, sz, seed] = ["aStart", "aVel", "aBirth", "aLife", "aColor", "aSize", "aSeed"].map(at) as THREE.BufferAttribute[];
        const speed = opts.speed ?? 1.6;
        const up = opts.up ?? 2.4;
        for (let i = 0; i < n; i++) {
          const k = cursor.current;
          cursor.current = (k + 1) % max;
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * speed;
          start!.setXYZ(k, o.x, o.y, o.z);
          vel!.setXYZ(k, Math.cos(a) * r, up * (0.55 + Math.random() * 0.6), Math.sin(a) * r);
          birth!.setX(k, time.current);
          life!.setX(k, 1.1 + Math.random() * 0.9);
          const c = colors[(Math.random() * colors.length) | 0] ?? new THREE.Color("#ffffff");
          color!.setXYZ(k, c.r, c.g, c.b);
          sz!.setX(k, (0.05 + Math.random() * 0.05) * size);
          seed!.setX(k, Math.random());
        }
        for (const a of [start, vel, birth, life, color, sz, seed]) a!.needsUpdate = true;
      },
    }),
    [geometry, max, budget, colors, size],
  );

  useFrame((_, dt) => {
    time.current += Math.min(dt, 0.05);
    mat.uniforms.uTime!.value = time.current;
    mat.uniforms.uScale!.value = 300 * dpr;
  });

  return <points geometry={geometry} material={mat} frustumCulled={false} />;
});

/** Particles that float through a scene for ever (bubbles in the nursery, stars in the robot lab). */
export function AmbientParticles({ kind, palette, count, area, center = [0, 0, 0], size = 1, speed = 1 }: { kind: ParticleKind; palette: string[]; count: number; area: [number, number, number]; center?: [number, number, number]; size?: number; speed?: number }) {
  const dpr = useThree((s) => s.viewport.dpr);
  const geometry = useMemo(() => {
    const g = makeGeometry(Math.max(1, count));
    const colors = palette.map((c) => new THREE.Color(c));
    const rise = kind === "bubbles" || kind === "sparkles" || kind === "stars" ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const c = colors[i % colors.length] ?? new THREE.Color("#fff");
      (g.getAttribute("aStart") as THREE.BufferAttribute).setXYZ(i, (Math.random() - 0.5) * area[0], (Math.random() - 0.5) * area[1], (Math.random() - 0.5) * area[2]);
      (g.getAttribute("aVel") as THREE.BufferAttribute).setXYZ(i, (Math.random() - 0.5) * 0.05, rise * (0.12 + Math.random() * 0.18) * speed, (Math.random() - 0.5) * 0.05);
      (g.getAttribute("aLife") as THREE.BufferAttribute).setX(i, 6 + Math.random() * 6);
      (g.getAttribute("aColor") as THREE.BufferAttribute).setXYZ(i, c.r, c.g, c.b);
      (g.getAttribute("aSize") as THREE.BufferAttribute).setX(i, (0.04 + Math.random() * 0.05) * size);
      (g.getAttribute("aSeed") as THREE.BufferAttribute).setX(i, Math.random());
    }
    return g;
  }, [count, area, palette, kind, size, speed]);
  const mat = useMemo(() => material(kind, true, area), [kind, area]);
  useFrame((state) => {
    mat.uniforms.uTime!.value = state.clock.elapsedTime;
    mat.uniforms.uScale!.value = 300 * dpr;
  });
  if (count <= 0) return null;
  return <points geometry={geometry} material={mat} position={center} frustumCulled={false} />;
}
