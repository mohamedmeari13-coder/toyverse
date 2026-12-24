import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildToy, materialCache, TOYS, toyCatalogue, type Detail } from "./index";
import { motion } from "./index";

const materials = materialCache();
const DETAILS: Detail[] = [0, 1, 2];

function meshes(root: THREE.Object3D) {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
}

describe("toy library", () => {
  it("has at least 40 original toys with unique ids", () => {
    expect(TOYS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(TOYS.map((t) => t.id)).size).toBe(TOYS.length);
    for (const t of TOYS) {
      expect(t.id).toMatch(/^[a-z0-9-]+$/);
      expect(t.name.en && t.name.ar && t.name.he).toBeTruthy();
      expect(t.variants.length).toBeGreaterThan(0);
      expect(new Set(t.variants.map((v) => v.key)).size).toBe(t.variants.length);
    }
  });

  it("lists every toy for menus without building geometry", () => {
    const list = toyCatalogue();
    expect(list.map((t) => t.id)).toEqual(TOYS.map((t) => t.id));
    expect(list.every((t) => /^#[0-9a-f]{6}$/i.test(t.variants[0]!.swatch))).toBe(true);
  });

  for (const def of TOYS) {
    it(`${def.id}: builds cleanly at every detail level`, () => {
      const tris: number[] = [];
      for (const detail of DETAILS) {
        const toy = buildToy(def, { detail, materials });
        const list = meshes(toy.root);
        expect(list.length).toBeGreaterThan(0);
        for (const m of list) {
          const g = m.geometry as THREE.BufferGeometry;
          const pos = g.getAttribute("position");
          expect(pos, `${def.id} ${m.name} has positions`).toBeTruthy();
          expect(g.getAttribute("normal"), `${def.id} ${m.name} has normals`).toBeTruthy();
          expect(g.getAttribute("uv"), `${def.id} ${m.name} has UVs`).toBeTruthy();
          const arr = pos.array as ArrayLike<number>;
          for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i]!)) throw new Error(`${def.id} ${m.name} has a NaN vertex`);
        }
        // Real-world scale, origin at the bottom centre.
        toy.root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(toy.root, true);
        expect(box.max.y - box.min.y).toBeCloseTo(def.heightCm / 100, 2);
        expect(Math.abs(box.min.y)).toBeLessThan(0.002);
        const centreX = (box.min.x + box.max.x) / 2;
        const centreZ = (box.min.z + box.max.z) / 2;
        const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
        expect(Math.abs(centreX)).toBeLessThan(span * 0.05 + 0.002);
        expect(Math.abs(centreZ)).toBeLessThan(span * 0.05 + 0.002);
        tris.push(toy.triangles);
        if (def.budget) expect(toy.triangles, `${def.id} detail ${detail} within budget`).toBeLessThanOrEqual(def.budget[detail]);
        // Clips only animate nodes that exist.
        for (const clip of toy.clips) {
          expect(clip.duration).toBeGreaterThan(0);
          for (const track of clip.tracks) {
            const nodeName = track.name.split(".")[0]!;
            expect(toy.root.getObjectByName(nodeName), `${def.id} clip ${clip.name} targets ${nodeName}`).toBeTruthy();
            for (const v of track.values) expect(Number.isFinite(v)).toBe(true);
          }
        }
        for (const p of toy.parts) expect(toy.root.getObjectByName(p.name), `${def.id} part ${p.name}`).toBeTruthy();
      }
      // More detail never means fewer triangles.
      expect(tris[0]!).toBeLessThanOrEqual(tris[1]!);
      expect(tris[1]!).toBeLessThanOrEqual(tris[2]!);
    });
  }

  it("builds every variant and keeps the same size", () => {
    for (const def of TOYS) {
      const sizes = def.variants.map((v) => buildToy(def, { detail: 0, variant: v.key, materials }).size.y);
      for (const s of sizes) expect(s).toBeCloseTo(sizes[0]!, 3);
    }
  });

  it("is deterministic: the same toy builds the same geometry twice", () => {
    const def = TOYS.find((t) => t.id === "teddy-bear")!;
    const a = buildToy(def, { detail: 1, materials });
    const b = buildToy(def, { detail: 1, materials });
    expect(a.triangles).toBe(b.triangles);
    const pa = meshes(a.root)[0]!.geometry.getAttribute("position").array;
    const pb = meshes(b.root)[0]!.geometry.getAttribute("position").array;
    expect(Array.from(pa.slice(0, 60))).toEqual(Array.from(pb.slice(0, 60)));
  });
});

describe("motion maths", () => {
  it("springs settle on the target", () => {
    let s = { x: 0, v: 0 };
    for (let i = 0; i < 600; i++) s = motion.springStep(s, 1, 170, 26, 1 / 60);
    expect(s.x).toBeCloseTo(1, 3);
    expect(Math.abs(s.v)).toBeLessThan(1e-3);
  });

  it("noise stays in range and the rng repeats from a seed", () => {
    const n = motion.createNoise(7);
    for (let i = 0; i < 200; i++) {
      const v = n.noise3(i * 0.37, i * 0.11, i * 0.05);
      expect(v).toBeGreaterThanOrEqual(-1);
      expect(v).toBeLessThanOrEqual(1);
    }
    const a = motion.rng(42);
    const b = motion.rng(42);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });

  it("catmull-rom passes through its points and bezier through its ends", () => {
    const pts: [number, number, number][] = [
      [0, 0, 0],
      [1, 0, 0],
      [2, 1, 0],
      [3, 1, 1],
    ];
    expect(motion.catmullRom(pts, 0)).toEqual([0, 0, 0]);
    const end = motion.catmullRom(pts, 1);
    expect(end[0]).toBeCloseTo(3, 6);
    expect(motion.bezier3(pts[0]!, pts[1]!, pts[2]!, pts[3]!, 0)).toEqual([0, 0, 0]);
    expect(motion.bezier3(pts[0]!, pts[1]!, pts[2]!, pts[3]!, 1)).toEqual([3, 1, 1]);
  });

  it("a ballistic throw lands where it was aimed", () => {
    const from: [number, number, number] = [0, 0, 0];
    const to: [number, number, number] = [2, 0, 1];
    const v = motion.ballisticVelocity(from, to, 1.2, 9.81);
    const p = motion.ballistic(from, v, 1.2, 9.81);
    expect(p[0]).toBeCloseTo(2, 6);
    expect(p[1]).toBeCloseTo(0, 6);
    expect(p[2]).toBeCloseTo(1, 6);
  });

  it("two-bone IK reaches a reachable target", () => {
    const r = motion.twoBoneIk(1, 0.8, 1.2, 0.6);
    expect(r.reached).toBe(true);
    // Forward kinematics puts the hand on the target.
    const hx = Math.cos(r.shoulder) + 0.8 * Math.cos(r.shoulder + r.elbow);
    const hy = Math.sin(r.shoulder) + 0.8 * Math.sin(r.shoulder + r.elbow);
    expect(hx).toBeCloseTo(1.2, 3);
    expect(hy).toBeCloseTo(0.6, 3);
  });
});
