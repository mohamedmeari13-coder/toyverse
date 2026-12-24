import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createNoise, rng } from "./motion";

/**
 * The building kit every toy in the library is made with. A toy definition receives a
 * BuildContext and adds shaped, materialised parts to it; finalize() then merges static parts per
 * material (fewer draw calls), puts the origin at the bottom centre, and scales the toy to its real
 * size in metres. Detail 2 is for product pages, 1 for scenes, 0 for crowds and instancing.
 */
export type Detail = 0 | 1 | 2;

export type MaterialKind = "plastic" | "matte" | "paint" | "wood" | "plush" | "rubber" | "metal" | "clay" | "glass" | "glow" | "fabric";

export interface LocalText {
  en: string;
  ar: string;
  he: string;
}

export interface ToyVariant {
  key: string;
  name: LocalText;
  /** Colour slots used by the toy ("body", "accent", …) → #rrggbb. */
  colors: Record<string, string>;
  /** Other choices a variant makes (letters on a block, number on a car). */
  options?: Record<string, string>;
}

export interface PartInfo {
  name: string;
  /** Direction the part moves in the exploded view (model units, before scaling). */
  explode?: [number, number, number];
  label?: LocalText;
}

export interface ToyDefinition {
  id: string;
  name: LocalText;
  /** Library shelf, used by the catalogue page of the asset library. */
  group: "plush" | "vehicles" | "space" | "animals" | "learning" | "baby" | "music" | "pretend" | "building" | "outdoor" | "world" | "decor";
  /** Real-world height of the toy in centimetres; the model is scaled to it. */
  heightCm: number;
  tags: string[];
  variants: ToyVariant[];
  /** Highest triangle count allowed at each detail level (checked by the tests). */
  budget?: [number, number, number];
  build(ctx: BuildContext): void;
}

export interface BuiltToy {
  id: string;
  root: THREE.Group;
  clips: THREE.AnimationClip[];
  parts: PartInfo[];
  /** Size in metres after scaling (width, height, depth). */
  size: THREE.Vector3;
  triangles: number;
  scale: number;
}

export interface BuildOptions {
  detail?: Detail;
  variant?: string;
  /** Override colour slots, e.g. a theme's palette. */
  colors?: Record<string, string>;
  /** Share materials between toys (the web app's MaterialManager passes its cache). */
  materials?: MaterialCache;
  /** Skip merging (keeps every piece separate; used by the exploded-view editor). */
  keepPieces?: boolean;
  seed?: number;
}

// ---------------------------------------------------------------- materials

export interface MaterialCache {
  get(kind: MaterialKind, color: string, extra?: string): THREE.Material;
}

/** Physically based materials tuned for toys: soft-touch plastic, glossy paint, wood, plush… */
export function makeMaterial(kind: MaterialKind, color: string): THREE.Material {
  const c = new THREE.Color(color);
  switch (kind) {
    case "plastic":
      return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.34, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28, name: `plastic ${color}` });
    case "paint":
      return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.22, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, name: `paint ${color}` });
    case "matte":
      return new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0, name: `matte ${color}` });
    case "wood":
      return new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0, vertexColors: true, name: `wood ${color}` });
    case "plush": {
      const sheen = c.clone().lerp(new THREE.Color("#ffffff"), 0.45);
      return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.96, metalness: 0, sheen: 1, sheenRoughness: 0.55, sheenColor: sheen, name: `plush ${color}` });
    }
    case "fabric":
      return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.88, sheen: 0.5, sheenRoughness: 0.7, sheenColor: c.clone().lerp(new THREE.Color("#ffffff"), 0.3), name: `fabric ${color}` });
    case "rubber":
      return new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, metalness: 0, name: `rubber ${color}` });
    case "metal":
      return new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.88, name: `metal ${color}` });
    case "clay":
      return new THREE.MeshStandardMaterial({ color: c, roughness: 0.84, metalness: 0, name: `clay ${color}` });
    case "glass":
      return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.55, clearcoat: 1, name: `glass ${color}` });
    case "glow":
      return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.2, roughness: 0.4, toneMapped: true, name: `glow ${color}` });
  }
}

export function materialCache(): MaterialCache & { all(): THREE.Material[] } {
  const map = new Map<string, THREE.Material>();
  return {
    get(kind, color, extra = "") {
      const key = `${kind}|${color.toLowerCase()}|${extra}`;
      let m = map.get(key);
      if (!m) {
        m = makeMaterial(kind, color);
        map.set(key, m);
      }
      return m;
    },
    all: () => [...map.values()],
  };
}

// ---------------------------------------------------------------- geometry helpers

const noise = createNoise(7);

/** Segment count for the current detail level, never below `min`. */
function segFor(detail: Detail, n: number, min = 3) {
  const f = detail === 2 ? 1 : detail === 1 ? 0.6 : 0.34;
  return Math.max(min, Math.round(n * f));
}

/** A smooth 2D profile through control points (for lathed bodies). */
export function smoothProfile(points: [number, number][], samples: number): THREE.Vector2[] {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return curve.getPoints(samples).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
}

/** A star outline. */
export function starShape(points: number, outer: number, inner: number, roundness = 0.0): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i <= points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else if (roundness > 0 && i % 2 === 1) {
      const pa = ((i - 0.5) / (points * 2)) * Math.PI * 2 + Math.PI / 2;
      s.quadraticCurveTo(Math.cos(pa) * (r + (outer - r) * roundness), Math.sin(pa) * (r + (outer - r) * roundness), x, y);
    } else s.lineTo(x, y);
  }
  return s;
}

/** A heart outline (balloons, decorations). */
export function heartShape(size: number): THREE.Shape {
  const s = new THREE.Shape();
  const k = size;
  s.moveTo(0, -0.9 * k);
  s.bezierCurveTo(-0.15 * k, -0.6 * k, -1 * k, -0.2 * k, -1 * k, 0.3 * k);
  s.bezierCurveTo(-1 * k, 0.85 * k, -0.25 * k, 1 * k, 0, 0.55 * k);
  s.bezierCurveTo(0.25 * k, 1 * k, 1 * k, 0.85 * k, 1 * k, 0.3 * k);
  s.bezierCurveTo(1 * k, -0.2 * k, 0.15 * k, -0.6 * k, 0, -0.9 * k);
  return s;
}

/**
 * A jigsaw piece outline on a unit square, with a tab (+1), blank (-1) or flat edge (0) on each
 * side: top, right, bottom, left.
 */
export function puzzleShape(size: number, edges: [number, number, number, number]): THREE.Shape {
  const s = new THREE.Shape();
  const h = size / 2;
  const corners: [number, number][] = [[-h, h], [h, h], [h, -h], [-h, -h]];
  s.moveTo(-h, h);
  for (let e = 0; e < 4; e++) {
    const [ax, ay] = corners[e]!;
    const [bx, by] = corners[(e + 1) % 4]!;
    const kind = edges[e]!;
    const dx = bx - ax, dy = by - ay;
    // Outward normal of a clockwise edge.
    const nx = dy / size, ny = -dx / size;
    if (kind === 0) {
      s.lineTo(bx, by);
      continue;
    }
    const at = (t: number, out: number): [number, number] => [ax + dx * t + nx * out * size * kind, ay + dy * t + ny * out * size * kind];
    const p1 = at(0.36, 0), p2 = at(0.4, 0.1), p3 = at(0.3, 0.26), p4 = at(0.5, 0.28), p5 = at(0.7, 0.26), p6 = at(0.6, 0.1), p7 = at(0.64, 0);
    s.lineTo(...p1);
    s.bezierCurveTo(...p2, ...p3, ...p4);
    s.bezierCurveTo(...p5, ...p6, ...p7);
    s.lineTo(bx, by);
  }
  return s;
}

export interface AddOptions {
  name?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number] | number;
  /** Parent part (from ctx.part); defaults to the toy's body. */
  parent?: THREE.Object3D;
  /** Wood grain, plush fuzz, or none. */
  surface?: "grain" | "fuzz" | "none";
  castShadow?: boolean;
}

export class BuildContext {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly detail: Detail;
  readonly random: () => number;
  readonly clips: THREE.AnimationClip[] = [];
  readonly parts: PartInfo[] = [];
  private readonly colors: Record<string, string>;
  private readonly options: Record<string, string>;
  private readonly materials: MaterialCache;

  constructor(readonly def: ToyDefinition, opts: BuildOptions) {
    this.detail = opts.detail ?? 2;
    this.random = rng(opts.seed ?? hashString(def.id));
    const variant = def.variants.find((v) => v.key === opts.variant) ?? def.variants[0]!;
    this.colors = { ...variant.colors, ...(opts.colors ?? {}) };
    this.options = variant.options ?? {};
    this.materials = opts.materials ?? materialCache();
    this.body.name = `${def.id}-body`;
    this.root.name = def.id;
    this.root.add(this.body);
  }

  /** Segments for this detail level. */
  seg(n: number, min = 3) {
    return segFor(this.detail, n, min);
  }

  /** A colour slot of the chosen variant, or a literal #rrggbb. */
  color(slot: string): string {
    if (slot.startsWith("#")) return slot;
    const c = this.colors[slot];
    if (!c) throw new Error(`${this.def.id}: no colour "${slot}"`);
    return c;
  }

  /** A non-colour choice of the chosen variant. */
  opt(key: string, fallback: string): string {
    return this.options[key] ?? fallback;
  }

  mat(kind: MaterialKind, slot: string): THREE.Material {
    return this.materials.get(kind, this.color(slot));
  }

  /** A named group that moves on its own (wheels, doors, arms). Animations and the exploded view target it. */
  part(name: string, opts: { parent?: THREE.Object3D; position?: [number, number, number]; rotation?: [number, number, number]; explode?: [number, number, number]; label?: LocalText } = {}) {
    const g = new THREE.Group();
    g.name = `${this.def.id}-${name}`;
    g.userData.part = true;
    if (opts.position) g.position.set(...opts.position);
    if (opts.rotation) g.rotation.set(...opts.rotation);
    if (opts.explode) g.userData.explode = opts.explode;
    (opts.parent ?? this.body).add(g);
    this.parts.push({ name: g.name, ...(opts.explode ? { explode: opts.explode } : {}), ...(opts.label ? { label: opts.label } : {}) });
    return g;
  }

  /** Adds one shaped piece with a material. */
  add(geometry: THREE.BufferGeometry, material: THREE.Material, opts: AddOptions = {}): THREE.Mesh {
    const g = geometry.index ? geometry : geometry; // keep as built; merged later
    if (opts.surface === "fuzz") fuzz(g, 0.012);
    const mesh = new THREE.Mesh(g, material);
    if (opts.name) mesh.name = opts.name;
    if (opts.position) mesh.position.set(...opts.position);
    if (opts.rotation) mesh.rotation.set(...opts.rotation);
    if (opts.scale !== undefined) {
      if (typeof opts.scale === "number") mesh.scale.setScalar(opts.scale);
      else mesh.scale.set(...opts.scale);
    }
    mesh.userData.surface = opts.surface ?? ((material as THREE.MeshStandardMaterial).vertexColors ? "grain" : "none");
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = true;
    (opts.parent ?? this.body).add(mesh);
    return mesh;
  }

  // Shape shortcuts -------------------------------------------------------

  box(w: number, h: number, d: number, r = 0.06): THREE.BufferGeometry {
    const radius = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    return new RoundedBoxGeometry(w, h, d, this.detail === 0 ? 1 : this.detail === 1 ? 2 : 4, Math.max(radius, 0.001));
  }

  sphere(r: number, w = 24, h = 16): THREE.BufferGeometry {
    return new THREE.SphereGeometry(r, this.seg(w, 6), this.seg(h, 4));
  }

  ellipsoid(rx: number, ry: number, rz: number, w = 24, h = 16): THREE.BufferGeometry {
    const g = this.sphere(1, w, h);
    g.scale(rx, ry, rz);
    return g;
  }

  capsule(r: number, length: number, seg = 16): THREE.BufferGeometry {
    return new THREE.CapsuleGeometry(r, length, this.seg(4, 2), this.seg(seg, 6));
  }

  cylinder(rTop: number, rBottom: number, h: number, seg = 24): THREE.BufferGeometry {
    return new THREE.CylinderGeometry(rTop, rBottom, h, this.seg(seg, 6), 1);
  }

  /** A cylinder with softly rounded rims (wheels, drums, rings, coins). */
  roundCylinder(r: number, h: number, bevel: number, seg = 32): THREE.BufferGeometry {
    const b = Math.min(bevel, r * 0.5, h * 0.5);
    const steps = this.seg(5, 2);
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, -h / 2)];
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI / 2 + (i / steps) * (Math.PI / 2);
      pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, -h / 2 + b + Math.sin(a) * b));
    }
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * (Math.PI / 2);
      pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b));
    }
    pts.push(new THREE.Vector2(0, h / 2));
    return new THREE.LatheGeometry(pts, this.seg(seg, 8));
  }

  /** A smooth body of revolution through (radius, height) control points. */
  lathe(points: [number, number][], seg = 32, samples = 24): THREE.BufferGeometry {
    return new THREE.LatheGeometry(smoothProfile(points, this.seg(samples, 6)), this.seg(seg, 8));
  }

  torus(R: number, r: number, seg = 32, tube = 14, arc = Math.PI * 2): THREE.BufferGeometry {
    return new THREE.TorusGeometry(R, r, this.seg(tube, 4), this.seg(seg, 8), arc);
  }

  cone(r: number, h: number, seg = 24): THREE.BufferGeometry {
    return new THREE.ConeGeometry(r, h, this.seg(seg, 6), 1);
  }

  /** A 2D outline pushed into a slab with rounded edges, centred on its depth. */
  extrude(shape: THREE.Shape | THREE.Shape[], depth: number, bevel = 0.03): THREE.BufferGeometry {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel * 0.9,
      bevelSegments: this.seg(4, 1),
      curveSegments: this.seg(14, 4),
    });
    g.translate(0, 0, -depth / 2);
    return g;
  }

  /** A rounded rod along points (handles, rails, antennas, letter strokes). */
  tube(points: [number, number, number][], radius: number, closed = false, seg = 8): THREE.BufferGeometry {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, "catmullrom", 0.2);
    const tubular = this.seg(Math.max(8, points.length * 6), 4);
    const g = new THREE.TubeGeometry(curve, tubular, radius, this.seg(seg, 4), closed);
    if (closed) return g;
    const capA = this.sphere(radius, seg + 2, Math.max(4, seg / 2));
    capA.translate(...points[0]!);
    const capB = this.sphere(radius, seg + 2, Math.max(4, seg / 2));
    capB.translate(...points[points.length - 1]!);
    return mergeAll([g, capA, capB]);
  }

  /** A rod whose radius changes along its length (tails, necks, trunks, tapered booms). */
  taper(points: [number, number, number][], radius: (t: number) => number, seg = 12, closeEnds = true): THREE.BufferGeometry {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.3);
    const tubular = this.seg(Math.max(12, points.length * 8), 6);
    const radial = this.seg(seg, 5);
    const g = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const c = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i <= tubular; i++) {
      const t = i / tubular;
      curve.getPointAt(t, c);
      const r = radius(t);
      for (let j = 0; j <= radial; j++) {
        const k = i * (radial + 1) + j;
        v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
        pos.setXYZ(k, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    if (!closeEnds) return g;
    const a = this.sphere(Math.max(radius(0), 1e-3), seg + 2, Math.max(4, seg / 2));
    a.translate(...points[0]!);
    const b = this.sphere(Math.max(radius(1), 1e-3), seg + 2, Math.max(4, seg / 2));
    b.translate(...points[points.length - 1]!);
    return mergeAll([g, a, b]);
  }

  // Common toy pieces ----------------------------------------------------

  /** A toy wheel: soft tyre, coloured hub and cap, facing ±x. Returns the wheel part. */
  wheel(name: string, r: number, width: number, at: [number, number, number], tyre = "tyre", hub = "hub", parent?: THREE.Object3D) {
    const w = this.part(name, { position: at, parent, explode: [Math.sign(at[0]) * 0.6, 0, 0] });
    const tyreGeo = this.roundCylinder(r, width, width * 0.38, 28);
    tyreGeo.rotateZ(Math.PI / 2);
    this.add(tyreGeo, this.mat("rubber", tyre), { parent: w });
    const hubGeo = this.roundCylinder(r * 0.58, width * 1.06, width * 0.2, 20);
    hubGeo.rotateZ(Math.PI / 2);
    this.add(hubGeo, this.mat("plastic", hub), { parent: w });
    if (this.detail > 0) {
      const cap = this.sphere(r * 0.22, 12, 8);
      cap.scale(0.6, 1, 1);
      cap.translate(Math.sign(at[0] || 1) * width * 0.52, 0, 0);
      this.add(cap, this.mat("metal", "#d9dde3"), { parent: w });
    }
    return w;
  }

  /** Friendly toy eyes: white, dark pupil and a glint, on the +z face at `at`. */
  eyes(at: [number, number, number], spacing: number, size: number, parent?: THREE.Object3D, look = 0) {
    for (const side of [-1, 1]) {
      const x = at[0] + side * spacing;
      this.add(this.sphere(size, 16, 12), this.mat("plastic", "#fdfdfb"), { position: [x, at[1], at[2]], scale: [1, 1.1, 0.55], parent });
      this.add(this.sphere(size * 0.62, 14, 10), this.mat("plastic", "#1d1b22"), { position: [x + look * size * 0.2, at[1] - size * 0.08, at[2] + size * 0.32], scale: [1, 1.1, 0.5], parent });
      if (this.detail > 0) this.add(this.sphere(size * 0.2, 8, 6), this.mat("glow", "#ffffff"), { position: [x + size * 0.18, at[1] + size * 0.24, at[2] + size * 0.6], parent, castShadow: false });
    }
  }

  /** A curved smile on the +z face. */
  smile(at: [number, number, number], width: number, radius: number, color = "#2a2230", parent?: THREE.Object3D) {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const a = Math.PI * (1.15 + t * 0.7);
      pts.push([at[0] + Math.cos(a) * width, at[1] + Math.sin(a) * width * 0.6 + width * 0.6, at[2]]);
    }
    this.add(this.tube(pts, radius, false, 6), this.mat("matte", color), { parent });
  }

  /** Adds an animation clip built with ./clips helpers. */
  clip(clip: THREE.AnimationClip) {
    this.clips.push(clip);
  }
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------------------------------------------------------------- surface treatment

/** Pushes vertices slightly along their normals with noise: a soft plush look. */
function fuzz(g: THREE.BufferGeometry, amount: number) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const nor = g.getAttribute("normal") as THREE.BufferAttribute;
  if (!nor) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = noise.fbm3(x * 9, y * 9, z * 9, 2) * amount;
    pos.setXYZ(i, x + nor.getX(i) * n, y + nor.getY(i) * n, z + nor.getZ(i) * n);
  }
  pos.needsUpdate = true;
}

/** Wood grain as vertex colours: growth rings plus fine streaks, around 0.78–1.05 of the base colour. */
function paintGrain(g: THREE.BufferGeometry, seed: number) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + seed, y = pos.getY(i), z = pos.getZ(i);
    const ring = Math.sin((Math.hypot(x * 1.3, z * 0.4) + noise.noise3(x * 2, y * 0.6, z * 2) * 0.35) * 26);
    const streak = noise.noise3(x * 30, y * 3, z * 30) * 0.06;
    const v = 0.92 + ring * 0.06 + streak;
    colors[i * 3] = v;
    colors[i * 3 + 1] = v * 0.985;
    colors[i * 3 + 2] = v * 0.96;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

function whiteColors(g: THREE.BufferGeometry) {
  const n = g.getAttribute("position").count;
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
}

/** Merges geometries that may differ in indexing and groups into one indexed geometry. */
export function mergeAll(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = geos.map((g) => {
    let x = g.index ? g.toNonIndexed() : g.clone();
    x.clearGroups();
    for (const name of Object.keys(x.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) x.deleteAttribute(name);
    if (!x.getAttribute("uv")) x.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(x.getAttribute("position").count * 2), 2));
    if (!x.getAttribute("normal")) x.computeVertexNormals();
    x = x as THREE.BufferGeometry;
    return x;
  });
  const anyColor = prepared.some((g) => g.getAttribute("color"));
  if (anyColor) for (const g of prepared) if (!g.getAttribute("color")) whiteColors(g);
  const merged = mergeGeometries(prepared, false);
  if (!merged) throw new Error("could not merge geometries");
  for (const g of prepared) g.dispose();
  return mergeVertices(merged, 1e-5);
}

// ---------------------------------------------------------------- finishing

function triangleCount(g: THREE.BufferGeometry) {
  return (g.index ? g.index.count : g.getAttribute("position").count) / 3;
}

/**
 * Merges the static meshes under each node by material, bakes surface treatments, puts the
 * origin at the bottom centre and scales the toy to its real height.
 */
export function finalize(ctx: BuildContext, keepPieces = false): BuiltToy {
  const { root, def } = ctx;
  root.updateMatrixWorld(true);

  // Surface paint first, in each piece's own space (grain follows the piece).
  let seed = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.vertexColors && !m.geometry.getAttribute("color")) {
      if (m.userData.surface === "grain") paintGrain(m.geometry, (seed += 3.7));
      else whiteColors(m.geometry);
    }
    if (!mat.vertexColors && m.geometry.getAttribute("color")) m.geometry.deleteAttribute("color");
  });

  if (!keepPieces) {
    const holders: THREE.Object3D[] = [];
    root.traverse((o) => {
      if (o === root || o === ctx.body || o.userData.part) holders.push(o);
    });
    for (const holder of holders) {
      const meshes = holder.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[];
      if (meshes.length < 2) continue;
      const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
      for (const m of meshes) {
        const list = byMaterial.get(m.material as THREE.Material) ?? [];
        list.push(m);
        byMaterial.set(m.material as THREE.Material, list);
      }
      for (const [material, list] of byMaterial) {
        if (list.length < 2) continue;
        const geos = list.map((m) => {
          m.updateMatrix();
          const g = m.geometry.clone();
          g.applyMatrix4(m.matrix);
          return g;
        });
        const merged = new THREE.Mesh(mergeAll(geos), material);
        merged.name = `${holder.name || def.id}-${(material.name || "part").replace(/\s+/g, "-")}`;
        merged.castShadow = true;
        merged.receiveShadow = true;
        for (const m of list) {
          holder.remove(m);
          m.geometry.dispose();
        }
        holder.add(merged);
      }
    }
  }

  // Index everything and make names unique (glTF animation targets are found by name).
  const names = new Set<string>();
  let triangles = 0;
  root.traverse((o) => {
    let n = o.name || `${def.id}-node`;
    let k = 1;
    while (names.has(n)) n = `${o.name || def.id}-${++k}`;
    o.name = n;
    names.add(n);
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      if (!m.geometry.index) m.geometry = mergeVertices(m.geometry, 1e-5);
      m.geometry.computeBoundingBox();
      m.geometry.computeBoundingSphere();
      triangles += triangleCount(m.geometry);
    }
  });

  // Bottom centre at the origin, real-world size.
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ctx.body, true);
  const height = box.max.y - box.min.y || 1;
  const scale = def.heightCm / 100 / height;
  const center = box.getCenter(new THREE.Vector3());
  ctx.body.position.set(-center.x, -box.min.y, -center.z);
  root.scale.setScalar(scale);
  root.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(root, true).getSize(new THREE.Vector3());
  root.userData = { toy: def.id, heightCm: def.heightCm, parts: ctx.parts, scale };
  return { id: def.id, root, clips: ctx.clips, parts: ctx.parts, size, triangles, scale };
}

/** Frees the GPU memory of a built toy (geometry only; shared materials stay cached). */
export function disposeToy(toy: { root: THREE.Object3D }, materialsToo = false) {
  toy.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    if (materialsToo) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
  });
}
