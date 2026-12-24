/**
 * Motion maths for playful animation, with no dependency on three.js so it can be unit-tested
 * and reused anywhere: seeded random numbers, simplex noise, critically damped and springy
 * springs, pendulums, Bezier and Catmull-Rom splines, ballistic arcs, easing, and a two-bone
 * inverse-kinematics solver for reaching arms.
 */

/** Small, fast, seeded random generator (mulberry32). The same seed always gives the same toys. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Simplex noise (Stefan Gustavson's algorithm, written from the published description) ----

const GRAD3 = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
] as const;

export function createNoise(seed = 1) {
  const random = rng(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const t = p[i]!;
    p[i] = p[j]!;
    p[j] = t;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]!;

  const F2 = 0.5 * (Math.sqrt(3) - 1);
  const G2 = (3 - Math.sqrt(3)) / 6;
  const F3 = 1 / 3;
  const G3 = 1 / 6;

  function noise2(xin: number, yin: number): number {
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0;
    const j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;
    const ii = i & 255;
    const jj = j & 255;
    let n = 0;
    const corner = (x: number, y: number, gi: number) => {
      const tt = 0.5 - x * x - y * y;
      if (tt < 0) return 0;
      const g = GRAD3[gi % 12]!;
      return tt * tt * tt * tt * (g[0] * x + g[1] * y);
    };
    n += corner(x0, y0, perm[ii + perm[jj]!]!);
    n += corner(x1, y1, perm[ii + i1 + perm[jj + j1]!]!);
    n += corner(x2, y2, perm[ii + 1 + perm[jj + 1]!]!);
    return 70 * n;
  }

  function noise3(xin: number, yin: number, zin: number): number {
    const s = (xin + yin + zin) * F3;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const k = Math.floor(zin + s);
    const t = (i + j + k) * G3;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);
    const z0 = zin - (k - t);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) [i1, j1, k1, i2, j2, k2] = [1, 0, 0, 1, 1, 0];
      else if (x0 >= z0) [i1, j1, k1, i2, j2, k2] = [1, 0, 0, 1, 0, 1];
      else [i1, j1, k1, i2, j2, k2] = [0, 0, 1, 1, 0, 1];
    } else if (y0 < z0) [i1, j1, k1, i2, j2, k2] = [0, 0, 1, 0, 1, 1];
    else if (x0 < z0) [i1, j1, k1, i2, j2, k2] = [0, 1, 0, 0, 1, 1];
    else [i1, j1, k1, i2, j2, k2] = [0, 1, 0, 1, 1, 0];
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
    const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    const corner = (x: number, y: number, z: number, gi: number) => {
      const tt = 0.6 - x * x - y * y - z * z;
      if (tt < 0) return 0;
      const g = GRAD3[gi % 12]!;
      return tt * tt * tt * tt * (g[0] * x + g[1] * y + g[2] * z);
    };
    const n =
      corner(x0, y0, z0, perm[ii + perm[jj + perm[kk]!]!]!) +
      corner(x1, y1, z1, perm[ii + i1 + perm[jj + j1 + perm[kk + k1]!]!]!) +
      corner(x2, y2, z2, perm[ii + i2 + perm[jj + j2 + perm[kk + k2]!]!]!) +
      corner(x3, y3, z3, perm[ii + 1 + perm[jj + 1 + perm[kk + 1]!]!]!);
    return 32 * n;
  }

  /** Fractal (several octaves) 3D noise in about -1..1. */
  function fbm3(x: number, y: number, z: number, octaves = 3): number {
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * noise3(x * freq, y * freq, z * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  }

  return { noise2, noise3, fbm3 };
}

// ---- Springs and oscillators ----

export interface SpringState {
  x: number;
  v: number;
}

/**
 * One step of a damped spring towards `target` (semi-implicit Euler, stable for game frame times).
 * stiffness k (1/s²), damping c (1/s). Critical damping is c = 2√k; below it the toy wobbles.
 */
export function springStep(s: SpringState, target: number, k: number, c: number, dt: number): SpringState {
  const step = Math.min(dt, 1 / 30);
  const a = -k * (s.x - target) - c * s.v;
  const v = s.v + a * step;
  return { x: s.x + v * step, v };
}

/** Exponential smoothing that is independent of frame rate (for camera parallax and follow). */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/** Damped pendulum: angle θ'' = -(g/L) sin θ - c θ'. Returns the new state. */
export function pendulumStep(s: { angle: number; velocity: number }, length: number, dt: number, damping = 0.15, g = 9.81) {
  const step = Math.min(dt, 1 / 60);
  const acc = -(g / length) * Math.sin(s.angle) - damping * s.velocity;
  const velocity = s.velocity + acc * step;
  return { angle: s.angle + velocity * step, velocity };
}

/** A soft "breathing" curve (0..1..0) with a short pause at the bottom, like a sleeping bear. */
export function breathe(t: number, period = 3.2): number {
  const p = (t % period) / period;
  return 0.5 - 0.5 * Math.cos(Math.min(1, p * 1.25) * Math.PI * 2);
}

/** Decaying elastic bounce for a toy that was tapped (1 at t=0 → 0). */
export function elastic(t: number, frequency = 4, decay = 5): number {
  return Math.exp(-decay * t) * Math.cos(frequency * Math.PI * 2 * t);
}

// ---- Curves ----

export type Vec3 = [number, number, number];

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export const ease = {
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t: number, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  outElastic: (t: number) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  outBounce: (t: number) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

/** Point on a cubic Bezier curve. */
export function bezier3(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1], a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2]];
}

/** Centripetal-free uniform Catmull-Rom through points; `closed` loops back to the start. */
export function catmullRom(points: Vec3[], t: number, closed = false): Vec3 {
  const n = points.length;
  if (n === 0) return [0, 0, 0];
  if (n === 1) return points[0]!;
  const segs = closed ? n : n - 1;
  const f = clamp(closed ? ((t % 1) + 1) % 1 : t, 0, 1) * segs;
  const i = Math.min(Math.floor(f), segs - 1);
  const u = f - i;
  const at = (k: number) => (closed ? points[((k % n) + n) % n]! : points[clamp(k, 0, n - 1)]!);
  const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
  const u2 = u * u, u3 = u2 * u;
  const out: Vec3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    out[k] = 0.5 * (2 * p1[k]! + (-p0[k]! + p2[k]!) * u + (2 * p0[k]! - 5 * p1[k]! + 4 * p2[k]! - p3[k]!) * u2 + (-p0[k]! + 3 * p1[k]! - 3 * p2[k]! + p3[k]!) * u3);
  }
  return out;
}

/** Position of a thrown object after t seconds (gravity along -y). */
export function ballistic(origin: Vec3, velocity: Vec3, t: number, g = 9.81): Vec3 {
  return [origin[0] + velocity[0] * t, origin[1] + velocity[1] * t - 0.5 * g * t * t, origin[2] + velocity[2] * t];
}

/** Launch velocity that lands a throw at `target` after `time` seconds. */
export function ballisticVelocity(origin: Vec3, target: Vec3, time: number, g = 9.81): Vec3 {
  return [(target[0] - origin[0]) / time, (target[1] - origin[1] + 0.5 * g * time * time) / time, (target[2] - origin[2]) / time];
}

// ---- Rotation ----

export type Quat = [number, number, number, number];

export function quatFromAxisAngle(axis: Vec3, angle: number): Quat {
  const len = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const s = Math.sin(angle / 2) / len;
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
}

/** Spherical interpolation between unit quaternions, taking the short way round. */
export function slerp(a: Quat, b: Quat, t: number): Quat {
  let [bx, by, bz, bw] = b;
  let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (cos < 0) {
    cos = -cos;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  if (cos > 0.9995) {
    const r: Quat = [lerp(a[0], bx, t), lerp(a[1], by, t), lerp(a[2], bz, t), lerp(a[3], bw, t)];
    const l = Math.hypot(...r);
    return [r[0] / l, r[1] / l, r[2] / l, r[3] / l];
  }
  const theta = Math.acos(cos);
  const s = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / s;
  const wb = Math.sin(t * theta) / s;
  return [a[0] * wa + bx * wb, a[1] * wa + by * wb, a[2] * wa + bz * wb, a[3] * wa + bw * wb];
}

// ---- Inverse kinematics ----

/**
 * Two-bone IK in a plane (shoulder → elbow → hand), by the law of cosines. Given bone lengths and
 * the target's distance and direction from the shoulder, returns the shoulder and elbow angles.
 * Targets out of reach are clamped, so the arm points straight at them.
 */
export function twoBoneIk(upper: number, lower: number, targetX: number, targetY: number, bendSign: 1 | -1 = 1) {
  const reach = upper + lower - 1e-4;
  let dist = Math.hypot(targetX, targetY);
  const minReach = Math.abs(upper - lower) + 1e-4;
  dist = clamp(dist, minReach, reach);
  const cosElbow = clamp((upper * upper + lower * lower - dist * dist) / (2 * upper * lower), -1, 1);
  const elbow = Math.PI - Math.acos(cosElbow);
  const cosInner = clamp((upper * upper + dist * dist - lower * lower) / (2 * upper * dist), -1, 1);
  const shoulder = Math.atan2(targetY, targetX) - bendSign * Math.acos(cosInner);
  return { shoulder, elbow: bendSign * elbow, reached: Math.hypot(targetX, targetY) <= upper + lower };
}
