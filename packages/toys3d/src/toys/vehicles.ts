import * as THREE from "three";
import { bob, combine, hinge, spin, swing } from "../clips";
import type { BuildContext, ToyDefinition } from "../core";
import { glyphGeometry } from "../glyphs";

/** Cars, trucks, construction vehicles, trains, planes and boats. Wheels are parts with a spin clip. */
const t = (en: string, ar: string, he: string) => ({ en, ar, he });

function sideProfile(points: [number, number][]): THREE.Shape {
  const s = new THREE.Shape();
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const pts = curve.getPoints(48);
  s.moveTo(pts[0]!.x, pts[0]!.y);
  for (const p of pts.slice(1)) s.lineTo(p.x, p.y);
  s.closePath();
  return s;
}

/** Extrudes a side outline (x = length, y = height) into a body facing +z, `width` wide. */
function carBody(c: BuildContext, outline: [number, number][], width: number, bevel = 0.08) {
  const g = c.extrude(sideProfile(outline), width - bevel * 2, bevel);
  g.rotateY(-Math.PI / 2);
  return g;
}

const CAR_COLORS = [
  { key: "red", name: t("Racing red", "أحمر سباق", "אדום מרוץ"), colors: { paint: "#e03131", trim: "#ffd43b", glass: "#9fd8ff", tyre: "#26262b", hub: "#f1f3f5" }, options: { number: "7" } },
  { key: "blue", name: t("Turbo blue", "أزرق توربو", "כחול טורבו"), colors: { paint: "#1c7ed6", trim: "#ffffff", glass: "#c5f6fa", tyre: "#26262b", hub: "#ffd43b" }, options: { number: "3" } },
  { key: "yellow", name: t("Sunshine", "أصفر مشمس", "צהוב שמש"), colors: { paint: "#fcc419", trim: "#212529", glass: "#a5d8ff", tyre: "#26262b", hub: "#e03131" }, options: { number: "5" } },
  { key: "green", name: t("Lime", "ليموني", "ליים"), colors: { paint: "#40c057", trim: "#f8f9fa", glass: "#99e9f2", tyre: "#26262b", hub: "#343a40" }, options: { number: "9" } },
];

export const racingCar: ToyDefinition = {
  id: "racing-car",
  name: t("Racing car", "سيارة سباق", "מכונית מרוץ"),
  group: "vehicles",
  heightCm: 8,
  tags: ["car", "racing", "vehicle"],
  budget: [3000, 10000, 32000],
  variants: CAR_COLORS,
  build(c) {
    const paint = c.mat("paint", "paint");
    // Low wedge body: nose at +x … tail at -x (rotated to face +z).
    c.add(carBody(c, [[1.1, 0.18], [1.0, 0.34], [0.4, 0.42], [0.1, 0.62], [-0.45, 0.64], [-0.8, 0.5], [-1.05, 0.48], [-1.1, 0.2], [0, 0.14]], 0.9), paint, { position: [0, 0.12, 0] });
    c.add(c.ellipsoid(0.26, 0.17, 0.34, 20, 12), c.mat("glass", "glass"), { position: [0, 0.74, -0.08] });
    const trim = c.mat("plastic", "trim");
    // Spoiler
    c.add(c.box(1.0, 0.06, 0.2, 0.025), trim, { position: [0, 0.86, -1.0] });
    for (const s of [-1, 1]) c.add(c.box(0.05, 0.22, 0.12, 0.02), trim, { position: [s * 0.32, 0.74, -0.98] });
    // Side number discs
    const num = c.opt("number", "7");
    for (const s of [-1, 1]) {
      c.add(c.roundCylinder(0.17, 0.02, 0.008, 24), c.mat("plastic", "#ffffff"), { position: [s * 0.455, 0.42, -0.15], rotation: [0, 0, Math.PI / 2] });
      const g = glyphGeometry(c, num, 0.2, 0.018);
      g.rotateY(s * Math.PI / 2);
      c.add(g, c.mat("plastic", "#1b1b1f"), { position: [s * 0.47, 0.42, -0.15] });
    }
    // Front stripe, headlights and exhausts
    c.add(c.box(0.18, 0.04, 0.9, 0.02), trim, { position: [0, 0.52, 0.55], rotation: [0.25, 0, 0] });
    for (const s of [-1, 1]) {
      c.add(c.sphere(0.06, 12, 8), c.mat("glow", "#fff4c2"), { position: [s * 0.3, 0.36, 1.08], scale: [1, 0.7, 0.5] });
      c.add(c.cylinder(0.045, 0.05, 0.16, 12), c.mat("metal", "#adb5bd"), { position: [s * 0.18, 0.28, -1.15], rotation: [Math.PI / 2, 0, 0] });
    }
    const wheels = [
      c.wheel("wheel-fl", 0.24, 0.2, [0.5, 0.24, 0.68]),
      c.wheel("wheel-fr", 0.24, 0.2, [-0.5, 0.24, 0.68]),
      c.wheel("wheel-rl", 0.29, 0.26, [0.52, 0.29, -0.62]),
      c.wheel("wheel-rr", 0.29, 0.26, [-0.52, 0.29, -0.62]),
    ];
    c.clip(spin("drive", wheels, "x", 0.6));
  },
};

export const cityCar: ToyDefinition = {
  id: "city-car",
  name: t("Little city car", "سيارة مدينة صغيرة", "מכונית עיר קטנה"),
  group: "vehicles",
  heightCm: 7,
  tags: ["car", "city", "vehicle"],
  budget: [2500, 8000, 24000],
  variants: [
    { key: "coral", name: t("Coral", "مرجاني", "אלמוג"), colors: { paint: "#ff6b6b", roof: "#fff5f5", glass: "#3b5bdb", tyre: "#2b2b30", hub: "#dee2e6" } },
    { key: "teal", name: t("Teal", "فيروزي", "טורקיז"), colors: { paint: "#12b886", roof: "#f8f9fa", glass: "#1864ab", tyre: "#2b2b30", hub: "#dee2e6" } },
    { key: "violet", name: t("Violet", "بنفسجي", "סגול"), colors: { paint: "#845ef7", roof: "#fff9db", glass: "#364fc7", tyre: "#2b2b30", hub: "#dee2e6" } },
    { key: "sun", name: t("Sun", "شمسي", "שמש"), colors: { paint: "#fab005", roof: "#ffffff", glass: "#1971c2", tyre: "#2b2b30", hub: "#dee2e6" } },
  ],
  build(c) {
    c.add(c.box(0.9, 0.42, 1.5, 0.18), c.mat("paint", "paint"), { position: [0, 0.4, 0] });
    // Cabin: a solid roof-coloured shell with window panels on every side.
    c.add(c.box(0.78, 0.4, 0.86, 0.16), c.mat("plastic", "roof"), { position: [0, 0.78, -0.1] });
    const glass = c.mat("paint", "glass");
    c.add(c.box(0.66, 0.24, 0.04, 0.05), glass, { position: [0, 0.78, 0.34], rotation: [-0.15, 0, 0] });
    c.add(c.box(0.66, 0.24, 0.04, 0.05), glass, { position: [0, 0.78, -0.54] });
    for (const s of [-1, 1]) c.add(c.box(0.04, 0.22, 0.66, 0.05), glass, { position: [s * 0.39, 0.79, -0.1] });
    for (const s of [-1, 1]) {
      c.add(c.sphere(0.07, 12, 8), c.mat("glow", "#fff4c2"), { position: [s * 0.3, 0.45, 0.75], scale: [1, 1, 0.4] });
      c.add(c.sphere(0.05, 10, 8), c.mat("glow", "#ff4d4f"), { position: [s * 0.32, 0.45, -0.75], scale: [1, 1, 0.4] });
    }
    c.add(c.box(0.7, 0.08, 0.06, 0.03), c.mat("metal", "#ced4da"), { position: [0, 0.26, 0.77] });
    const wheels = [-1, 1].flatMap((s) => [0.48, -0.48].map((z) => c.wheel(`wheel-${s > 0 ? "l" : "r"}${z > 0 ? "f" : "b"}`, 0.2, 0.16, [s * 0.44, 0.2, z])));
    c.clip(spin("drive", wheels, "x", 0.5));
  },
};

export const rcCar: ToyDefinition = {
  id: "rc-truck",
  name: t("Remote-control monster truck", "شاحنة ضخمة بالتحكم عن بعد", "משאית מפלצת על שלט"),
  group: "vehicles",
  heightCm: 16,
  tags: ["remote-control", "truck", "vehicle", "batteries"],
  budget: [3000, 12000, 36000],
  variants: [
    { key: "lava", name: t("Lava", "حمم", "לבה"), colors: { paint: "#f76707", cage: "#212529", glass: "#99e9f2", tyre: "#1f1f24", hub: "#ffd43b" } },
    { key: "volt", name: t("Volt", "فولت", "וולט"), colors: { paint: "#94d82d", cage: "#343a40", glass: "#d0ebff", tyre: "#1f1f24", hub: "#f03e3e" } },
  ],
  build(c) {
    c.add(c.box(0.9, 0.18, 1.4, 0.06), c.mat("metal", "#495057"), { position: [0, 0.62, 0] });
    c.add(c.box(1.0, 0.38, 1.3, 0.16), c.mat("paint", "paint"), { position: [0, 0.92, -0.05] });
    c.add(c.box(0.8, 0.3, 0.6, 0.12), c.mat("glass", "glass"), { position: [0, 1.22, -0.12] });
    const cage = c.mat("metal", "cage");
    for (const s of [-1, 1]) c.add(c.tube([[s * 0.42, 1.1, 0.25], [s * 0.4, 1.46, 0.08], [s * 0.4, 1.46, -0.38], [s * 0.42, 1.1, -0.5]], 0.035), cage, {});
    c.add(c.tube([[-0.4, 1.46, 0.08], [0.4, 1.46, 0.08]], 0.035), cage, {});
    for (const s of [-1, 1]) c.add(c.sphere(0.06, 12, 8), c.mat("glow", "#fff3bf"), { position: [s * 0.28, 1.47, 0.12] });
    c.add(c.tube([[0.36, 1.1, -0.6], [0.37, 1.5, -0.62], [0.38, 1.85, -0.64]], 0.012, false, 6), c.mat("rubber", "#111111"), {});
    c.add(c.sphere(0.03, 8, 6), c.mat("plastic", "#f03e3e"), { position: [0.38, 1.86, -0.64] });
    const wheels = [-1, 1].flatMap((s) => [0.5, -0.5].map((z) => c.wheel(`wheel-${s > 0 ? "l" : "r"}${z > 0 ? "f" : "b"}`, 0.42, 0.34, [s * 0.6, 0.42, z], "tyre", "hub")));
    // Tread blocks on each tyre
    if (c.detail > 0) {
      for (const w of wheels) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          c.add(new THREE.BoxGeometry(0.3, 0.07, 0.1), c.mat("rubber", "tyre"), { parent: w, position: [0, Math.cos(a) * 0.42, Math.sin(a) * 0.42], rotation: [-a, 0, 0] });
        }
      }
    }
    c.clip(spin("drive", wheels, "x", 0.7));
  },
};

export const dumpTruck: ToyDefinition = {
  id: "dump-truck",
  name: t("Dump truck", "شاحنة قلّابة", "משאית רכינה"),
  group: "building",
  heightCm: 14,
  tags: ["truck", "construction", "vehicle"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "classic", name: t("Site yellow", "أصفر الورشة", "צהוב אתר"), colors: { cab: "#fab005", bed: "#f76707", glass: "#a5d8ff", tyre: "#2b2b30", hub: "#495057" } },
    { key: "red", name: t("Fire red", "أحمر", "אדום"), colors: { cab: "#e03131", bed: "#1971c2", glass: "#a5d8ff", tyre: "#2b2b30", hub: "#f1f3f5" } },
  ],
  build(c) {
    c.add(c.box(0.9, 0.16, 2.0, 0.05), c.mat("metal", "#495057"), { position: [0, 0.38, 0] });
    c.add(c.box(0.9, 0.7, 0.62, 0.14), c.mat("paint", "cab"), { position: [0, 0.8, 0.66] });
    c.add(c.box(0.82, 0.3, 0.1, 0.05), c.mat("glass", "glass"), { position: [0, 0.98, 0.97] });
    for (const s of [-1, 1]) c.add(c.box(0.06, 0.28, 0.4, 0.04), c.mat("glass", "glass"), { position: [s * 0.45, 0.98, 0.66] });
    const bed = c.part("bed", { position: [0, 0.48, -0.86], explode: [0, 0.4, -0.2], label: t("Tipping bed", "الصندوق القلّاب", "ארגז רכין") });
    const bm = c.mat("paint", "bed");
    c.add(c.box(0.96, 0.08, 1.2, 0.03), bm, { parent: bed, position: [0, 0.04, 0.6] });
    for (const s of [-1, 1]) c.add(c.box(0.08, 0.46, 1.2, 0.03), bm, { parent: bed, position: [s * 0.44, 0.27, 0.6] });
    c.add(c.box(0.96, 0.5, 0.08, 0.03), bm, { parent: bed, position: [0, 0.28, 1.18] });
    c.add(c.box(0.96, 0.36, 0.08, 0.03), bm, { parent: bed, position: [0, 0.22, 0.02], rotation: [0.25, 0, 0] });
    const wheels = [c.wheel("wheel-fl", 0.26, 0.22, [0.48, 0.26, 0.62]), c.wheel("wheel-fr", 0.26, 0.22, [-0.48, 0.26, 0.62]), c.wheel("wheel-bl", 0.26, 0.22, [0.48, 0.26, -0.6]), c.wheel("wheel-br", 0.26, 0.22, [-0.48, 0.26, -0.6])];
    c.clip(hinge("tip", bed, "x", -0.75, 3));
    c.clip(spin("drive", wheels, "x", 0.6));
  },
};

export const excavator: ToyDefinition = {
  id: "excavator",
  name: t("Excavator", "حفّارة", "מחפר"),
  group: "building",
  heightCm: 18,
  tags: ["construction", "digger", "vehicle"],
  budget: [4000, 14000, 40000],
  variants: [
    { key: "yellow", name: t("Digger yellow", "أصفر", "צהוב"), colors: { body: "#fcc419", arm: "#f59f00", glass: "#a5d8ff", track: "#2b2b30" } },
    { key: "orange", name: t("Clay orange", "برتقالي", "כתום"), colors: { body: "#ff922b", arm: "#e8590c", glass: "#c5f6fa", track: "#2b2b30" } },
  ],
  build(c) {
    const track = c.mat("rubber", "track");
    for (const s of [-1, 1]) {
      c.add(c.box(0.32, 0.3, 1.4, 0.14), track, { position: [s * 0.45, 0.15, 0] });
      for (let i = 0; i < 4; i++) c.add(c.roundCylinder(0.1, 0.34, 0.03, 14), c.mat("metal", "#868e96"), { position: [s * 0.45, 0.15, -0.48 + i * 0.32], rotation: [0, 0, Math.PI / 2] });
    }
    const turret = c.part("turret", { position: [0, 0.34, 0], explode: [0, 0.3, 0] });
    const body = c.mat("paint", "body");
    c.add(c.roundCylinder(0.3, 0.1, 0.03, 24), c.mat("metal", "#495057"), { parent: turret, position: [0, 0.04, 0] });
    c.add(c.box(1.0, 0.36, 1.1, 0.12), body, { parent: turret, position: [0, 0.27, -0.1] });
    c.add(c.box(0.46, 0.5, 0.46, 0.1), body, { parent: turret, position: [0.22, 0.68, 0.1] });
    c.add(c.box(0.4, 0.3, 0.42, 0.06), c.mat("glass", "glass"), { parent: turret, position: [0.22, 0.74, 0.12] });
    const arm = c.mat("paint", "arm");
    const boom = c.part("boom", { parent: turret, position: [-0.2, 0.5, 0.3], rotation: [-0.6, 0, 0], explode: [0, 0.2, 0.3] });
    c.add(c.box(0.16, 0.18, 0.9, 0.05), arm, { parent: boom, position: [0, 0, 0.45] });
    const stick = c.part("stick", { parent: boom, position: [0, 0, 0.88], rotation: [1.5, 0, 0] });
    c.add(c.box(0.13, 0.14, 0.7, 0.04), arm, { parent: stick, position: [0, 0, 0.35] });
    const bucket = c.part("bucket", { parent: stick, position: [0, 0, 0.7], rotation: [0.5, 0, 0] });
    c.add(c.box(0.34, 0.24, 0.12, 0.04), c.mat("metal", "#868e96"), { parent: bucket, position: [0, -0.06, 0.06] });
    for (let i = -1; i <= 1; i++) c.add(c.cone(0.03, 0.08, 6), c.mat("metal", "#adb5bd"), { parent: bucket, position: [i * 0.11, -0.2, 0.08], rotation: [Math.PI, 0, 0] });
    c.clip(combine("dig", [swing("b", [{ node: boom, axis: "x", angle: 0.25 }], 3), swing("s", [{ node: stick, axis: "x", angle: 0.35, phase: 0.1 }], 3), swing("k", [{ node: bucket, axis: "x", angle: 0.5, phase: 0.2 }], 3)]));
    c.clip(swing("turn", [{ node: turret, axis: "y", angle: 0.6 }], 5));
  },
};

export const cementMixer: ToyDefinition = {
  id: "cement-mixer",
  name: t("Cement mixer", "خلاطة إسمنت", "מערבל בטון"),
  group: "building",
  heightCm: 13,
  tags: ["construction", "truck", "vehicle"],
  budget: [3000, 10000, 30000],
  variants: [{ key: "classic", name: t("Classic", "كلاسيكي", "קלאסי"), colors: { cab: "#228be6", drum: "#f1f3f5", stripe: "#fa5252", glass: "#a5d8ff", tyre: "#2b2b30", hub: "#ced4da" } }],
  build(c) {
    c.add(c.box(0.84, 0.16, 2.0, 0.05), c.mat("metal", "#495057"), { position: [0, 0.38, 0] });
    c.add(c.box(0.86, 0.66, 0.6, 0.14), c.mat("paint", "cab"), { position: [0, 0.78, 0.68] });
    c.add(c.box(0.8, 0.28, 0.1, 0.05), c.mat("glass", "glass"), { position: [0, 0.94, 0.98] });
    const drum = c.part("drum", { position: [0, 0.94, -0.42], rotation: [0.25, 0, 0], explode: [0, 0.4, 0] });
    const dg = c.lathe([[0, -0.7], [0.22, -0.68], [0.44, -0.3], [0.48, 0.1], [0.34, 0.55], [0.14, 0.72], [0, 0.72]], 32, 20);
    dg.rotateX(Math.PI / 2);
    c.add(dg, c.mat("plastic", "drum"), { parent: drum });
    for (let i = 0; i < 3; i++) {
      const pts: [number, number, number][] = [];
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const a = u * Math.PI * 2 + (i * Math.PI * 2) / 3;
        const z = -0.5 + u * 0.9;
        const r = 0.47 - Math.abs(z - 0.05) * 0.25;
        pts.push([Math.cos(a) * r, Math.sin(a) * r, z]);
      }
      c.add(c.tube(pts, 0.03, false, 6), c.mat("plastic", "stripe"), { parent: drum });
    }
    const wheels = [c.wheel("wheel-fl", 0.25, 0.2, [0.45, 0.25, 0.66]), c.wheel("wheel-fr", 0.25, 0.2, [-0.45, 0.25, 0.66]), c.wheel("wheel-bl", 0.25, 0.2, [0.45, 0.25, -0.62]), c.wheel("wheel-br", 0.25, 0.2, [-0.45, 0.25, -0.62])];
    c.clip(spin("mix", [drum], "z", 2.4));
    c.clip(spin("drive", wheels, "x", 0.6));
  },
};

export const trainEngine: ToyDefinition = {
  id: "train-engine",
  name: t("Wooden train engine", "قاطرة خشبية", "קטר עץ"),
  group: "vehicles",
  heightCm: 11,
  tags: ["train", "wood", "vehicle"],
  budget: [4000, 12000, 36000],
  variants: [
    { key: "red", name: t("Red express", "السريع الأحمر", "האקספרס האדום"), colors: { boiler: "#e03131", cab: "#1c7ed6", roof: "#212529", wood: "#d9a066", trim: "#ffd43b", tyre: "#2b2b30", hub: "#ffd43b" } },
    { key: "green", name: t("Forest line", "خط الغابة", "קו היער"), colors: { boiler: "#2f9e44", cab: "#e8590c", roof: "#343a40", wood: "#c58f5a", trim: "#fff3bf", tyre: "#2b2b30", hub: "#fa5252" } },
  ],
  build(c) {
    const wood = c.mat("wood", "wood");
    c.add(c.box(0.8, 0.2, 1.9, 0.05), wood, { position: [0, 0.36, 0], surface: "grain" });
    const boiler = c.roundCylinder(0.34, 1.1, 0.08, 28);
    boiler.rotateX(Math.PI / 2);
    c.add(boiler, c.mat("paint", "boiler"), { position: [0, 0.78, 0.35] });
    for (const z of [0.05, 0.55]) {
      const ring = c.torus(0.345, 0.03, 28, 8);
      c.add(ring, c.mat("plastic", "trim"), { position: [0, 0.78, z] });
    }
    c.add(c.lathe([[0.1, 0], [0.12, 0.22], [0.2, 0.34], [0.18, 0.4], [0, 0.4]], 20, 10), c.mat("plastic", "roof"), { position: [0, 1.08, 0.7] });
    c.add(c.sphere(0.13, 16, 10), c.mat("plastic", "trim"), { position: [0, 1.12, 0.3], scale: [1, 0.7, 1] });
    c.add(c.box(0.84, 0.86, 0.66, 0.08), c.mat("paint", "cab"), { position: [0, 0.89, -0.55] });
    c.add(c.box(0.98, 0.1, 0.84, 0.04), c.mat("plastic", "roof"), { position: [0, 1.36, -0.55] });
    for (const s of [-1, 1]) c.add(c.box(0.04, 0.26, 0.3, 0.03), c.mat("glass", "#bde0ff"), { position: [s * 0.42, 1.02, -0.55] });
    c.add(c.extrude(sideProfile([[-0.36, 0], [0.36, 0], [0, 0.26]]), 0.3, 0.02), c.mat("plastic", "trim"), { position: [0, 0.28, 0.98], rotation: [-Math.PI / 2 - 0.9, 0, 0], scale: [1, 1, 1] });
    c.add(c.tube([[0, 0.36, -0.95], [0, 0.36, -1.12]], 0.04), c.mat("metal", "#adb5bd"), {});
    const wheels = [-1, 1].flatMap((s) => [0.62, 0.12, -0.5].map((z, i) => c.wheel(`wheel-${s > 0 ? "l" : "r"}${i}`, i === 2 ? 0.24 : 0.2, 0.12, [s * 0.42, i === 2 ? 0.24 : 0.2, z], "tyre", "hub")));
    c.clip(spin("drive", wheels, "x", 0.8));
    const puff = c.part("chimney-puff", { position: [0, 1.6, 0.7] });
    c.add(c.sphere(0.12, 12, 8), c.mat("clay", "#ffffff"), { parent: puff });
    c.clip(bob("puff", puff, 0.08, 1.2));
  },
};

export const trainWagon: ToyDefinition = {
  id: "train-wagon",
  name: t("Train wagon with blocks", "عربة قطار مع مكعبات", "קרון רכבת עם קוביות"),
  group: "vehicles",
  heightCm: 9,
  tags: ["train", "wood", "vehicle"],
  budget: [2500, 9000, 28000],
  variants: [{ key: "mixed", name: t("Colour blocks", "مكعبات ملوّنة", "קוביות צבעוניות"), colors: { wood: "#d9a066", side: "#fab005", a: "#e03131", b: "#1c7ed6", c: "#2f9e44", tyre: "#2b2b30", hub: "#e03131" } }],
  build(c) {
    const wood = c.mat("wood", "wood");
    c.add(c.box(0.8, 0.16, 1.4, 0.05), wood, { position: [0, 0.34, 0], surface: "grain" });
    for (const s of [-1, 1]) c.add(c.box(0.06, 0.22, 1.3, 0.025), c.mat("plastic", "side"), { position: [s * 0.38, 0.52, 0] });
    const blocks = [["a", -0.35], ["b", 0.0], ["c", 0.35]] as const;
    for (const [slot, z] of blocks) c.add(c.box(0.36, 0.36, 0.3, 0.05), c.mat("wood", slot), { position: [0, 0.62, z], rotation: [0, c.random() * 0.4 - 0.2, 0], surface: "grain" });
    c.add(c.cylinder(0.12, 0.12, 0.3, 16), c.mat("wood", "side"), { position: [0.05, 0.95, 0], surface: "grain" });
    const wheels = [-1, 1].flatMap((s) => [0.42, -0.42].map((z) => c.wheel(`wheel-${s > 0 ? "l" : "r"}${z > 0 ? "f" : "b"}`, 0.19, 0.12, [s * 0.42, 0.19, z], "tyre", "hub")));
    c.add(c.tube([[0, 0.34, 0.7], [0, 0.34, 0.86]], 0.04), c.mat("metal", "#adb5bd"), {});
    c.clip(spin("drive", wheels, "x", 0.8));
  },
};

export const railTrack: ToyDefinition = {
  id: "rail-track",
  name: t("Curved wooden track", "سكة خشبية منحنية", "מסילת עץ מעוקלת"),
  group: "vehicles",
  heightCm: 1.2,
  tags: ["train", "track", "wood"],
  budget: [1500, 5000, 16000],
  variants: [{ key: "natural", name: t("Beech", "زان", "אשור"), colors: { wood: "#e2b984", groove: "#a87447" } }],
  build(c) {
    const R = 2.2, w = 0.5;
    const shape = new THREE.Shape();
    const arc = Math.PI / 4;
    shape.absarc(0, 0, R + w, 0, arc, false);
    shape.absarc(0, 0, R - w, arc, 0, true);
    const g = c.extrude(shape, 0.18, 0.04);
    g.rotateX(-Math.PI / 2);
    c.add(g, c.mat("wood", "wood"), { surface: "grain" });
    for (const r of [R - 0.22, R + 0.22]) {
      const groove = c.torus(r, 0.05, 24, 6, arc);
      groove.rotateX(-Math.PI / 2);
      c.add(groove, c.mat("wood", "groove"), { position: [0, 0.115, 0], scale: [1, 0.35, 1], surface: "grain" });
    }
    // Peg and hole connectors
    c.add(c.cylinder(0.12, 0.12, 0.16, 14), c.mat("wood", "wood"), { position: [R, 0, -0.2], surface: "grain" });
  },
};

export const toyAirplane: ToyDefinition = {
  id: "toy-airplane",
  name: t("Propeller plane", "طائرة مروحية", "מטוס מדחף"),
  group: "vehicles",
  heightCm: 10,
  tags: ["plane", "air", "vehicle"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "sky", name: t("Sky blue", "أزرق سماوي", "תכלת"), colors: { body: "#4dabf7", wing: "#ffffff", trim: "#ff6b6b", glass: "#e7f5ff", tyre: "#2b2b30", hub: "#f1f3f5" } },
    { key: "cherry", name: t("Cherry", "كرزي", "דובדבן"), colors: { body: "#f03e3e", wing: "#fff9db", trim: "#1c7ed6", glass: "#e7f5ff", tyre: "#2b2b30", hub: "#f1f3f5" } },
  ],
  build(c) {
    const body = c.lathe([[0, -1.1], [0.12, -1.0], [0.26, -0.3], [0.32, 0.4], [0.28, 0.8], [0.18, 1.0], [0, 1.02]], 28, 20);
    body.rotateX(Math.PI / 2);
    c.add(body, c.mat("paint", "body"), { position: [0, 0.55, 0] });
    c.add(c.ellipsoid(0.2, 0.16, 0.3, 18, 12), c.mat("glass", "glass"), { position: [0, 0.78, 0.25] });
    const wing = new THREE.Shape();
    wing.moveTo(-1.2, 0.1);
    wing.quadraticCurveTo(-1.3, 0.35, -1.1, 0.4);
    wing.lineTo(1.1, 0.4);
    wing.quadraticCurveTo(1.3, 0.35, 1.2, 0.1);
    wing.quadraticCurveTo(0, -0.1, -1.2, 0.1);
    const wg = c.extrude(wing, 0.08, 0.03);
    wg.rotateX(Math.PI / 2);
    c.add(wg, c.mat("plastic", "wing"), { position: [0, 0.52, 0.45] });
    for (const s of [-1, 1]) c.add(c.box(0.28, 0.02, 0.1, 0.01), c.mat("plastic", "trim"), { position: [s * 0.9, 0.57, 0.18] });
    const tail = new THREE.Shape();
    tail.moveTo(0, 0);
    tail.lineTo(0.35, 0);
    tail.quadraticCurveTo(0.12, 0.2, 0.05, 0.42);
    tail.lineTo(0, 0.42);
    const tg = c.extrude(tail, 0.05, 0.02);
    tg.rotateY(Math.PI / 2);
    c.add(tg, c.mat("plastic", "trim"), { position: [0, 0.75, -0.75] });
    const stab = c.box(0.9, 0.04, 0.24, 0.02);
    c.add(stab, c.mat("plastic", "wing"), { position: [0, 0.62, -0.92] });
    const prop = c.part("propeller", { position: [0, 0.55, 1.12], explode: [0, 0, 0.4] });
    c.add(c.sphere(0.09, 14, 10), c.mat("plastic", "trim"), { parent: prop, scale: [1, 1, 1.4] });
    for (const a of [0, Math.PI]) c.add(c.box(0.07, 0.42, 0.03, 0.015), c.mat("plastic", "#343a40"), { parent: prop, position: [0, Math.cos(a) * 0.24, 0.04], rotation: [0, 0.25, a] });
    for (const s of [-1, 1]) {
      c.add(c.tube([[s * 0.15, 0.4, 0.5], [s * 0.2, 0.18, 0.52]], 0.02), c.mat("metal", "#adb5bd"), {});
      c.wheel(`wheel-${s}`, 0.1, 0.07, [s * 0.22, 0.1, 0.52]);
    }
    c.clip(spin("fly", [prop], "z", 0.25));
  },
};

export const helicopter: ToyDefinition = {
  id: "helicopter",
  name: t("Rescue helicopter", "مروحية إنقاذ", "מסוק חילוץ"),
  group: "vehicles",
  heightCm: 12,
  tags: ["helicopter", "air", "vehicle"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "rescue", name: t("Rescue red", "أحمر الإنقاذ", "אדום חילוץ"), colors: { body: "#f03e3e", trim: "#ffffff", glass: "#a5d8ff", rotor: "#343a40" } },
    { key: "sun", name: t("Sunny", "مشمس", "שמשי"), colors: { body: "#ffd43b", trim: "#1c7ed6", glass: "#a5d8ff", rotor: "#343a40" } },
  ],
  build(c) {
    c.add(c.ellipsoid(0.48, 0.42, 0.62, 28, 20), c.mat("paint", "body"), { position: [0, 0.62, 0.1] });
    c.add(c.ellipsoid(0.38, 0.3, 0.32, 22, 16), c.mat("glass", "glass"), { position: [0, 0.72, 0.42] });
    c.add(c.taper([[0, 0.7, -0.4], [0, 0.76, -0.9], [0, 0.82, -1.3]], (u) => 0.16 - u * 0.1, 12), c.mat("paint", "body"), {});
    c.add(c.box(0.04, 0.3, 0.22, 0.02), c.mat("plastic", "trim"), { position: [0, 0.95, -1.3] });
    for (const s of [-1, 1]) {
      c.add(c.tube([[s * 0.32, 0.08, 0.55], [s * 0.34, 0.06, 0.1], [s * 0.34, 0.06, -0.35], [s * 0.32, 0.12, -0.45]], 0.035), c.mat("metal", "#868e96"), {});
      c.add(c.tube([[s * 0.32, 0.08, 0.25], [s * 0.26, 0.32, 0.25]], 0.025), c.mat("metal", "#868e96"), {});
      c.add(c.box(0.02, 0.18, 0.18, 0.01), c.mat("plastic", "trim"), { position: [s * 0.47, 0.6, 0.0] });
    }
    const rotor = c.part("rotor", { position: [0, 1.08, 0.05], explode: [0, 0.5, 0] });
    c.add(c.cylinder(0.06, 0.08, 0.14, 12), c.mat("metal", "#868e96"), { parent: rotor, position: [0, -0.04, 0] });
    for (let i = 0; i < 4; i++) c.add(c.box(0.1, 0.025, 0.9, 0.012), c.mat("plastic", "rotor"), { parent: rotor, position: [Math.sin((i * Math.PI) / 2) * 0.45, 0.04, Math.cos((i * Math.PI) / 2) * 0.45], rotation: [0, (i * Math.PI) / 2, 0.06] });
    const tailRotor = c.part("tail-rotor", { position: [0.05, 0.86, -1.32] });
    for (let i = 0; i < 2; i++) c.add(c.box(0.02, 0.32, 0.05, 0.01), c.mat("plastic", "rotor"), { parent: tailRotor, rotation: [(i * Math.PI) / 2, 0, 0] });
    c.clip(combine("fly", [spin("r", [rotor], "y", 0.3), spin("t", [tailRotor], "x", 0.2)]));
  },
};

export const sailBoat: ToyDefinition = {
  id: "sail-boat",
  name: t("Sail boat", "قارب شراعي", "סירת מפרש"),
  group: "outdoor",
  heightCm: 20,
  tags: ["boat", "water", "bath"],
  budget: [2500, 9000, 26000],
  variants: [
    { key: "harbour", name: t("Harbour", "الميناء", "נמל"), colors: { hull: "#1971c2", deck: "#e2b984", sail: "#fff9f0", stripe: "#f03e3e", flag: "#ffd43b" } },
    { key: "sunset", name: t("Sunset", "الغروب", "שקיעה"), colors: { hull: "#e8590c", deck: "#e2b984", sail: "#fff4e6", stripe: "#7048e8", flag: "#20c997" } },
  ],
  build(c) {
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-0.42, 0.0);
    hullShape.quadraticCurveTo(-0.45, 0.6, 0, 1.05);
    hullShape.quadraticCurveTo(0.45, 0.6, 0.42, 0.0);
    hullShape.quadraticCurveTo(0.42, -0.42, 0, -0.45);
    hullShape.quadraticCurveTo(-0.42, -0.42, -0.42, 0);
    const hull = c.extrude(hullShape, 0.34, 0.08);
    hull.rotateX(Math.PI / 2);
    c.add(hull, c.mat("paint", "hull"), { position: [0, 0.24, 0], scale: [1, 1, 1] });
    const deck = c.extrude(hullShape, 0.04, 0.02);
    deck.rotateX(Math.PI / 2);
    c.add(deck, c.mat("wood", "deck"), { position: [0, 0.43, 0], scale: [0.86, 1, 0.86], surface: "grain" });
    c.add(c.torus(0.44, 0.025, 32, 6), c.mat("plastic", "stripe"), { position: [0, 0.32, 0.25], rotation: [Math.PI / 2, 0, 0], scale: [1, 1.55, 1] });
    const sails = c.part("sails", { position: [0, 0.44, 0.15] });
    c.add(c.cylinder(0.03, 0.035, 1.6, 10), c.mat("wood", "deck"), { parent: sails, position: [0, 0.8, 0], surface: "grain" });
    const sail = new THREE.Shape();
    sail.moveTo(0, 0.1);
    sail.lineTo(0, 1.5);
    sail.quadraticCurveTo(0.35, 0.8, 0.75, 0.1);
    sail.lineTo(0, 0.1);
    const sg = c.extrude(sail, 0.02, 0.01);
    sg.rotateY(-Math.PI / 2);
    c.add(sg, c.mat("fabric", "sail"), { parent: sails, position: [0.02, 0, -0.03] });
    const jib = new THREE.Shape();
    jib.moveTo(0, 0.1);
    jib.lineTo(0, 1.2);
    jib.quadraticCurveTo(-0.15, 0.6, -0.42, 0.1);
    const jg = c.extrude(jib, 0.02, 0.01);
    jg.rotateY(-Math.PI / 2);
    c.add(jg, c.mat("fabric", "stripe"), { parent: sails, position: [0.02, 0, 0.04] });
    c.add(c.box(0.02, 0.12, 0.2, 0.01), c.mat("fabric", "flag"), { parent: sails, position: [0, 1.65, -0.1] });
    c.clip(swing("rock", [{ node: sails, axis: "z", angle: 0.08 }], 3));
  },
};

export const submarine: ToyDefinition = {
  id: "submarine",
  name: t("Yellow submarine", "غواصة صفراء", "צוללת צהובה"),
  group: "outdoor",
  heightCm: 12,
  tags: ["boat", "water", "bath"],
  budget: [2500, 9000, 28000],
  variants: [
    { key: "yellow", name: t("Sunny yellow", "أصفر مشمس", "צהוב שמש"), colors: { body: "#ffd43b", trim: "#f76707", glass: "#99e9f2" } },
    { key: "deep", name: t("Deep sea", "أعماق البحر", "מעמקי הים"), colors: { body: "#3bc9db", trim: "#f783ac", glass: "#e3fafc" } },
  ],
  build(c) {
    const hull = c.capsule(0.42, 1.0, 24);
    hull.rotateX(Math.PI / 2);
    c.add(hull, c.mat("plastic", "body"), { position: [0, 0.45, 0] });
    c.add(c.box(0.34, 0.38, 0.6, 0.12), c.mat("plastic", "body"), { position: [0, 0.98, 0.05] });
    c.add(c.tube([[0.05, 1.15, 0.1], [0.05, 1.45, 0.1], [0.05, 1.5, 0.22]], 0.035), c.mat("metal", "#868e96"), {});
    for (const s of [-1, 1]) for (const z of [0.3, -0.05, -0.4]) {
      c.add(c.torus(0.1, 0.025, 18, 8), c.mat("metal", "#ced4da"), { position: [s * 0.41, 0.5, z], rotation: [0, Math.PI / 2, 0] });
      c.add(c.sphere(0.09, 14, 10), c.mat("glass", "glass"), { position: [s * 0.4, 0.5, z], scale: [0.4, 1, 1] });
    }
    const prop = c.part("propeller", { position: [0, 0.45, -0.98], explode: [0, 0, -0.4] });
    c.add(c.sphere(0.07, 12, 8), c.mat("plastic", "trim"), { parent: prop });
    for (let i = 0; i < 3; i++) c.add(c.box(0.06, 0.3, 0.025, 0.012), c.mat("plastic", "trim"), { parent: prop, position: [Math.sin((i * 2 * Math.PI) / 3) * 0.15, Math.cos((i * 2 * Math.PI) / 3) * 0.15, 0], rotation: [0, 0.4, (-i * 2 * Math.PI) / 3] });
    for (const s of [-1, 1]) c.add(c.box(0.36, 0.04, 0.18, 0.02), c.mat("plastic", "trim"), { position: [s * 0.32, 0.45, -0.75] });
    c.clip(spin("dive", [prop], "z", 0.4));
  },
};

export const VEHICLE_TOYS = [racingCar, cityCar, rcCar, dumpTruck, excavator, cementMixer, trainEngine, trainWagon, railTrack, toyAirplane, helicopter, sailBoat, submarine];
