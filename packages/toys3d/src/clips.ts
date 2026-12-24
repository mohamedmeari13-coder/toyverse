import * as THREE from "three";

/**
 * Animation clips made from sampled maths, so they export to glTF as ordinary keyframe tracks and
 * play in any viewer. Each helper targets a named node (a part made with ctx.part).
 */
type Axis = "x" | "y" | "z";
const AXES: Record<Axis, THREE.Vector3> = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

function times(duration: number, steps: number) {
  return Array.from({ length: steps + 1 }, (_, i) => (i / steps) * duration);
}

/** Rotation track from an angle function (radians over time), about one axis, keeping the node's rest rotation. */
export function rotationTrack(node: THREE.Object3D, axis: Axis, duration: number, angle: (t: number) => number, steps = 24) {
  const base = node.quaternion.clone();
  const turn = new THREE.Quaternion();
  const values: number[] = [];
  const ts = times(duration, steps);
  for (const t of ts) {
    // Spin in the part's own frame, on top of its rest rotation.
    const q = base.clone().multiply(turn.setFromAxisAngle(AXES[axis], angle(t / duration)));
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${node.name}.quaternion`, ts, values);
}

export function positionTrack(node: THREE.Object3D, duration: number, offset: (t: number) => [number, number, number], steps = 24) {
  const base = node.position.clone();
  const values: number[] = [];
  const ts = times(duration, steps);
  for (const t of ts) {
    const [x, y, z] = offset(t / duration);
    values.push(base.x + x, base.y + y, base.z + z);
  }
  return new THREE.VectorKeyframeTrack(`${node.name}.position`, ts, values);
}

export function scaleTrack(node: THREE.Object3D, duration: number, factor: (t: number) => [number, number, number], steps = 24) {
  const base = node.scale.clone();
  const values: number[] = [];
  const ts = times(duration, steps);
  for (const t of ts) {
    const [x, y, z] = factor(t / duration);
    values.push(base.x * x, base.y * y, base.z * z);
  }
  return new THREE.VectorKeyframeTrack(`${node.name}.scale`, ts, values);
}

const TAU = Math.PI * 2;

/** Endless spin (wheels, rotors, propellers, ferris wheels). */
export function spin(name: string, nodes: THREE.Object3D[], axis: Axis, duration: number, turns = 1) {
  return new THREE.AnimationClip(name, duration, nodes.map((n) => rotationTrack(n, axis, duration, (p) => p * TAU * turns, 16)));
}

/** Gentle up-and-down float. */
export function bob(name: string, node: THREE.Object3D, height: number, duration: number) {
  return new THREE.AnimationClip(name, duration, [positionTrack(node, duration, (p) => [0, Math.sin(p * TAU) * height, 0])]);
}

/** Breathing: a slow swell of the chest. */
export function breathe(name: string, node: THREE.Object3D, amount: number, duration: number) {
  return new THREE.AnimationClip(name, duration, [
    scaleTrack(node, duration, (p) => {
      const s = 0.5 - 0.5 * Math.cos(p * TAU);
      return [1 + amount * s, 1 + amount * 0.6 * s, 1 + amount * s];
    }),
  ]);
}

/** Back-and-forth swing (waving arms, rocking horses, pendulums, drumsticks). */
export function swing(name: string, nodes: { node: THREE.Object3D; axis: Axis; angle: number; phase?: number }[], duration: number) {
  return new THREE.AnimationClip(
    name,
    duration,
    nodes.map(({ node, axis, angle, phase = 0 }) => rotationTrack(node, axis, duration, (p) => Math.sin((p + phase) * TAU) * angle)),
  );
}

/** Opens a hinge and closes it again (doors, lids, oven doors, buckets). */
export function hinge(name: string, node: THREE.Object3D, axis: Axis, angle: number, duration: number, lift = 0) {
  const curve = (p: number) => {
    // open quickly with a small overshoot, hold, close softly
    if (p < 0.3) {
      const t = p / 0.3;
      return 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
    }
    if (p < 0.7) return 1;
    const t = (p - 0.7) / 0.3;
    return 1 - t * t * (3 - 2 * t);
  };
  const tracks: THREE.KeyframeTrack[] = [rotationTrack(node, axis, duration, (p) => curve(p) * angle, 30)];
  if (lift) tracks.push(positionTrack(node, duration, (p) => [0, curve(p) * lift, 0], 30));
  return new THREE.AnimationClip(name, duration, tracks);
}

export function combine(name: string, clips: THREE.AnimationClip[]) {
  const duration = Math.max(...clips.map((c) => c.duration));
  return new THREE.AnimationClip(name, duration, clips.flatMap((c) => c.tracks));
}
