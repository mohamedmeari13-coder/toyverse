import * as THREE from "three";
import { bob, combine, hinge, rotationTrack, spin, swing } from "../clips";
import type { BuildContext, ToyDefinition } from "../core";
import { heartShape, starShape } from "../core";

/** Pretend-play sets, building toys, outdoor toys and the pieces of the miniature toy world. */
const t = (en: string, ar: string, he: string) => ({ en, ar, he });

function prism(c: BuildContext, w: number, h: number, d: number, bevel = 0.03) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  return c.extrude(s, d, bevel);
}

function windowPane(c: BuildContext, parent: THREE.Object3D | undefined, at: [number, number, number], w: number, h: number, frame: string, rotY = 0) {
  const g = c.box(w, h, 0.04, 0.02);
  g.rotateY(rotY);
  c.add(g, c.mat("glass", "#cfe8ff"), { parent, position: at });
  const f = c.box(w + 0.06, 0.04, 0.06, 0.015);
  f.rotateY(rotY);
  c.add(f, c.mat("plastic", frame), { parent, position: [at[0], at[1] - h / 2, at[2]] });
  const m = c.box(0.03, h, 0.05, 0.01);
  m.rotateY(rotY);
  c.add(m, c.mat("plastic", frame), { parent, position: at });
}

export const dollhouse: ToyDefinition = {
  id: "dollhouse",
  name: t("Two-storey dollhouse", "بيت دمى من طابقين", "בית בובות דו־קומתי"),
  group: "pretend",
  heightCm: 62,
  tags: ["dollhouse", "pretend", "wood"],
  budget: [6000, 20000, 56000],
  variants: [
    { key: "cottage", name: t("Cottage", "كوخ", "קוטג׳"), colors: { wall: "#fff4e6", roof: "#e8590c", trim: "#ffffff", door: "#2f9e44", floor: "#e2b984", sofa: "#f06595", bed: "#4dabf7" } },
    { key: "seaside", name: t("Seaside", "شاطئي", "חוף"), colors: { wall: "#e7f5ff", roof: "#1c7ed6", trim: "#ffffff", door: "#fcc419", floor: "#e9c38f", sofa: "#ff922b", bed: "#20c997" } },
  ],
  build(c) {
    const wall = c.mat("wood", "wall");
    const floor = c.mat("wood", "floor");
    // Open back: the side walls and front frame show the rooms.
    c.add(c.box(2.0, 0.08, 1.2, 0.03), floor, { position: [0, 0.04, 0], surface: "grain" });
    c.add(c.box(2.0, 0.06, 1.2, 0.02), floor, { position: [0, 1.06, 0], surface: "grain" });
    for (const s of [-1, 1]) c.add(c.box(0.08, 2.0, 1.2, 0.03), wall, { position: [s * 0.96, 1.0, 0], surface: "grain" });
    c.add(c.box(2.0, 2.0, 0.08, 0.03), wall, { position: [0, 1.0, -0.56], surface: "grain" });
    const roof = c.part("roof", { position: [0, 2.0, 0], explode: [0, 0.8, 0], label: t("Roof", "السقف", "גג") });
    const r = prism(c, 2.3, 0.9, 1.3, 0.04);
    c.add(r, c.mat("wood", "roof"), { parent: roof, surface: "grain" });
    c.add(c.box(0.22, 0.5, 0.22, 0.03), c.mat("wood", "roof"), { parent: roof, position: [0.6, 0.55, -0.2], surface: "grain" });
    windowPane(c, roof, [0, 0.35, 0.66], 0.3, 0.26, "trim");
    // Front facade with door and windows on the left half; the right half is open.
    const front = c.mat("wood", "wall");
    c.add(c.box(1.0, 2.0, 0.06, 0.02), front, { position: [-0.5, 1.0, 0.58], surface: "grain" });
    windowPane(c, undefined, [-0.5, 1.5, 0.62], 0.4, 0.36, "trim");
    const door = c.part("door", { position: [-0.72, 0.1, 0.62], explode: [0, 0, 0.4], label: t("Front door", "الباب الأمامي", "דלת כניסה") });
    c.add(c.box(0.36, 0.66, 0.05, 0.03), c.mat("wood", "door"), { parent: door, position: [0.18, 0.33, 0], surface: "grain" });
    c.add(c.sphere(0.03, 10, 8), c.mat("metal", "#ffd43b"), { parent: door, position: [0.3, 0.33, 0.04] });
    c.add(c.box(0.5, 0.06, 0.24, 0.02), c.mat("wood", "trim"), { position: [-0.54, 0.84, 0.72], surface: "grain" });
    // Furniture
    const sofa = c.mat("fabric", "sofa");
    c.add(c.box(0.6, 0.2, 0.26, 0.07), sofa, { position: [0.4, 0.2, -0.2] });
    c.add(c.box(0.6, 0.26, 0.08, 0.04), sofa, { position: [0.4, 0.32, -0.34] });
    c.add(c.roundCylinder(0.14, 0.04, 0.015, 20), c.mat("wood", "floor"), { position: [0.4, 0.28, 0.15], surface: "grain" });
    c.add(c.box(0.56, 0.12, 0.36, 0.04), c.mat("wood", "floor"), { position: [0.42, 1.18, -0.15], surface: "grain" });
    c.add(c.box(0.54, 0.08, 0.34, 0.04), c.mat("fabric", "bed"), { position: [0.42, 1.27, -0.15] });
    c.add(c.box(0.16, 0.06, 0.12, 0.03), c.mat("fabric", "#ffffff"), { position: [0.6, 1.33, -0.15] });
    c.add(c.tube([[0.2, 1.1, 0.3], [0.2, 1.4, 0.3]], 0.02), c.mat("wood", "trim"), { surface: "grain" });
    c.add(c.sphere(0.07, 12, 8), c.mat("glow", "#fff3bf"), { position: [0.2, 1.44, 0.3] });
    c.clip(hinge("open-door", door, "y", -1.4, 3));
    c.clip(hinge("lift-roof", roof, "x", 0, 3, 0.4));
  },
};

export const miniKitchen: ToyDefinition = {
  id: "mini-kitchen",
  name: t("Play kitchen", "مطبخ اللعب", "מטבח משחק"),
  group: "pretend",
  heightCm: 80,
  tags: ["kitchen", "pretend", "wood"],
  budget: [5000, 16000, 48000],
  variants: [
    { key: "mint", name: t("Mint", "نعناعي", "מנטה"), colors: { cab: "#c3fae8", top: "#e2b984", door: "#ffffff", knob: "#ff6b6b", pot: "#ff922b", tile: "#fff9db" } },
    { key: "blush", name: t("Blush", "وردي فاتح", "ורוד עדין"), colors: { cab: "#ffdeeb", top: "#e2b984", door: "#ffffff", knob: "#4dabf7", pot: "#20c997", tile: "#f8f9fa" } },
  ],
  build(c) {
    const cab = c.mat("wood", "cab");
    c.add(c.box(1.6, 0.9, 0.7, 0.05), cab, { position: [0, 0.45, 0], surface: "grain" });
    c.add(c.box(1.7, 0.08, 0.78, 0.03), c.mat("wood", "top"), { position: [0, 0.94, 0], surface: "grain" });
    c.add(c.box(1.6, 0.9, 0.08, 0.03), c.mat("wood", "tile"), { position: [0, 1.43, -0.32], surface: "grain" });
    c.add(c.box(1.7, 0.08, 0.3, 0.03), c.mat("wood", "top"), { position: [0, 1.62, -0.2], surface: "grain" });
    for (const [x, z] of [[-0.55, 0.12], [-0.25, 0.12], [-0.55, -0.16], [-0.25, -0.16]] as const) {
      const burner = c.torus(0.08, 0.018, 20, 6);
      burner.rotateX(Math.PI / 2);
      c.add(burner, c.mat("matte", "#343a40"), { position: [x, 0.99, z] });
    }
    const oven = c.part("oven-door", { position: [-0.4, 0.12, 0.36], explode: [0, 0, 0.4], label: t("Oven door", "باب الفرن", "דלת התנור") });
    c.add(c.box(0.6, 0.56, 0.04, 0.03), c.mat("wood", "door"), { parent: oven, position: [0, 0.28, 0], surface: "grain" });
    c.add(c.box(0.42, 0.3, 0.02, 0.02), c.mat("glass", "#343a40"), { parent: oven, position: [0, 0.3, 0.02] });
    c.add(c.tube([[-0.2, 0.52, 0.06], [0.2, 0.52, 0.06]], 0.018), c.mat("metal", "#ced4da"), { parent: oven });
    for (let i = 0; i < 3; i++) c.add(c.roundCylinder(0.04, 0.04, 0.01, 14), c.mat("plastic", "knob"), { position: [-0.6 + i * 0.2, 0.8, 0.36], rotation: [Math.PI / 2, 0, 0] });
    c.add(c.box(0.42, 0.06, 0.36, 0.03), c.mat("metal", "#adb5bd"), { position: [0.42, 0.97, 0] });
    c.add(c.tube([[0.42, 0.98, -0.28], [0.42, 1.25, -0.28], [0.42, 1.3, -0.12], [0.42, 1.18, -0.05]], 0.025), c.mat("metal", "#ced4da"), {});
    c.add(c.box(0.6, 0.56, 0.04, 0.03), c.mat("wood", "door"), { position: [0.4, 0.4, 0.36], surface: "grain" });
    const pot = c.part("pot", { position: [-0.55, 1.0, 0.12], explode: [0, 0.4, 0] });
    c.add(c.lathe([[0.0, 0], [0.14, 0], [0.15, 0.14], [0.13, 0.15], [0.0, 0.12]], 24, 8), c.mat("plastic", "pot"), { parent: pot });
    c.add(c.sphere(0.03, 10, 8), c.mat("plastic", "pot"), { parent: pot, position: [0, 0.17, 0] });
    for (const s of [-1, 1]) c.add(c.torus(0.04, 0.012, 12, 6), c.mat("plastic", "pot"), { parent: pot, position: [s * 0.16, 0.12, 0], rotation: [0, Math.PI / 2, 0] });
    c.clip(hinge("open-oven", oven, "x", 1.3, 3));
    c.clip(bob("simmer", pot, 0.015, 0.4));
  },
};

export const toyCastle: ToyDefinition = {
  id: "toy-castle",
  name: t("Knights' castle", "قلعة الفرسان", "טירת האבירים"),
  group: "pretend",
  heightCm: 40,
  tags: ["castle", "pretend", "wood"],
  budget: [6000, 20000, 56000],
  variants: [
    { key: "stone", name: t("Stone grey", "رمادي حجري", "אפור אבן"), colors: { stone: "#ced4da", roof: "#e03131", gate: "#a8703e", flag: "#fcc419" } },
    { key: "fairy", name: t("Fairy pink", "وردي خيالي", "ורוד אגדות"), colors: { stone: "#ffe3ec", roof: "#9775fa", gate: "#e9c38f", flag: "#20c997" } },
  ],
  build(c) {
    const stone = c.mat("clay", "stone");
    c.add(c.box(1.6, 0.8, 1.2, 0.04), stone, { position: [0, 0.4, 0] });
    const crenel = (x: number, y: number, z: number, w: number, d: number) => {
      const n = Math.max(2, Math.round(w / 0.22));
      for (let i = 0; i < n; i++) c.add(c.box(0.12, 0.14, 0.12, 0.02), stone, { position: [x - w / 2 + (i + 0.5) * (w / n), y, z] });
      void d;
    };
    crenel(0, 0.87, 0.55, 1.4, 0.1);
    crenel(0, 0.87, -0.55, 1.4, 0.1);
    for (const [x, z] of [[-0.85, 0.6], [0.85, 0.6], [-0.85, -0.6], [0.85, -0.6]] as const) {
      c.add(c.cylinder(0.24, 0.26, 1.3, 24), stone, { position: [x, 0.65, z] });
      c.add(c.cone(0.32, 0.6, 24), c.mat("plastic", "roof"), { position: [x, 1.6, z] });
      c.add(c.tube([[x, 1.88, z], [x, 2.15, z]], 0.015), c.mat("metal", "#868e96"), {});
      c.add(c.box(0.02, 0.1, 0.18, 0.01), c.mat("fabric", "flag"), { position: [x, 2.1, z + 0.09] });
      windowPane(c, undefined, [x, 0.95, z + (z > 0 ? 0.25 : -0.25)], 0.08, 0.18, "gate");
    }
    c.add(c.box(0.5, 0.55, 0.04, 0.02), c.mat("matte", "#3b2a1e"), { position: [0, 0.28, 0.61] });
    const gate = c.part("drawbridge", { position: [0, 0.02, 0.63], explode: [0, 0, 0.5], label: t("Drawbridge", "الجسر المتحرّك", "גשר נע") });
    c.add(c.box(0.46, 0.04, 0.56, 0.015), c.mat("wood", "gate"), { parent: gate, position: [0, 0, 0.28], surface: "grain" });
    c.add(c.cylinder(0.32, 0.34, 0.9, 24), stone, { position: [0, 1.25, -0.1] });
    c.add(c.cone(0.42, 0.7, 24), c.mat("plastic", "roof"), { position: [0, 2.05, -0.1] });
    c.clip(hinge("lower-bridge", gate, "x", -1.4, 3));
  },
};

export const giftBox: ToyDefinition = {
  id: "gift-box",
  name: t("Gift box", "علبة هدية", "קופסת מתנה"),
  group: "decor",
  heightCm: 16,
  tags: ["gift", "decor", "wrapping"],
  budget: [2000, 8000, 24000],
  variants: [
    { key: "red", name: t("Ruby with gold ribbon", "أحمر بشريط ذهبي", "אדום עם סרט זהב"), colors: { paper: "#e03131", ribbon: "#fcc419" } },
    { key: "blue", name: t("Blue with silver ribbon", "أزرق بشريط فضي", "כחול עם סרט כסוף"), colors: { paper: "#1c7ed6", ribbon: "#f1f3f5" } },
    { key: "green", name: t("Green with pink ribbon", "أخضر بشريط وردي", "ירוק עם סרט ורוד"), colors: { paper: "#2f9e44", ribbon: "#faa2c1" } },
    { key: "purple", name: t("Purple with yellow ribbon", "بنفسجي بشريط أصفر", "סגול עם סרט צהוב"), colors: { paper: "#7048e8", ribbon: "#ffe066" } },
  ],
  build(c) {
    const paper = c.mat("matte", "paper");
    const ribbon = c.mat("fabric", "ribbon");
    c.add(c.box(1.0, 0.8, 1.0, 0.05), paper, { position: [0, 0.4, 0] });
    for (const r of [0, Math.PI / 2]) {
      const g = c.box(0.18, 0.81, 1.02, 0.02);
      g.rotateY(r);
      c.add(g, ribbon, { position: [0, 0.4, 0] });
    }
    const lid = c.part("lid", { position: [0, 0.8, 0], explode: [0, 0.6, 0], label: t("Lid", "الغطاء", "מכסה") });
    c.add(c.box(1.08, 0.2, 1.08, 0.05), paper, { parent: lid, position: [0, 0.08, 0] });
    for (const r of [0, Math.PI / 2]) {
      const g = c.box(0.19, 0.21, 1.1, 0.02);
      g.rotateY(r);
      c.add(g, ribbon, { parent: lid, position: [0, 0.08, 0] });
    }
    for (const s of [-1, 1]) {
      const loop = c.torus(0.16, 0.05, 20, 8);
      loop.scale(1.25, 1, 0.5);
      c.add(loop, ribbon, { parent: lid, position: [s * 0.17, 0.32, 0], rotation: [0, 0, s * 0.5] });
    }
    c.add(c.sphere(0.08, 12, 10), ribbon, { parent: lid, position: [0, 0.24, 0] });
    c.clip(hinge("open", lid, "z", 0.6, 2.4, 0.5));
  },
};

export const ferrisWheel: ToyDefinition = {
  id: "ferris-wheel",
  name: t("Mini Ferris wheel", "دولاب هواء صغير", "גלגל ענק קטן"),
  group: "world",
  heightCm: 36,
  tags: ["fair", "decor", "world"],
  budget: [5000, 18000, 50000],
  variants: [{ key: "fair", name: t("Fairground", "مدينة الملاهي", "לונה פארק"), colors: { frame: "#f8f9fa", rim: "#fa5252", c0: "#4dabf7", c1: "#ffd43b", c2: "#69db7c", c3: "#f783ac", c4: "#9775fa", c5: "#ff922b", light: "#fff3bf" } }],
  build(c) {
    const frame = c.mat("metal", "frame");
    for (const s of [-1, 1]) {
      c.add(c.tube([[-0.7, 0, s * 0.3], [0, 1.25, s * 0.3]], 0.04), frame, {});
      c.add(c.tube([[0.7, 0, s * 0.3], [0, 1.25, s * 0.3]], 0.04), frame, {});
    }
    c.add(c.box(1.8, 0.08, 0.9, 0.03), c.mat("plastic", "rim"), { position: [0, 0.04, 0] });
    const wheel = c.part("wheel", { position: [0, 1.25, 0], explode: [0, 0, 0.4] });
    const R = 0.95;
    for (const z of [-0.18, 0.18]) {
      c.add(c.torus(R, 0.03, 48, 8), c.mat("plastic", "rim"), { parent: wheel, position: [0, 0, z] });
      const n = c.detail === 0 ? 6 : 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        c.add(c.tube([[0, 0, z], [Math.cos(a) * R, Math.sin(a) * R, z]], 0.012, false, 4), frame, { parent: wheel });
        if (c.detail > 0) c.add(c.sphere(0.025, 8, 6), c.mat("glow", "light"), { parent: wheel, position: [Math.cos(a + Math.PI / n) * R, Math.sin(a + Math.PI / n) * R, z * 1.2] });
      }
    }
    c.add(c.cylinder(0.07, 0.07, 0.7, 14), frame, { parent: wheel, rotation: [Math.PI / 2, 0, 0] });
    const cabins: THREE.Object3D[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const hanger = c.part(`cabin-${i}`, { parent: wheel, position: [Math.cos(a) * R, Math.sin(a) * R, 0] });
      c.add(c.tube([[0, 0, -0.18], [0, 0, 0.18]], 0.012, false, 4), frame, { parent: hanger });
      c.add(c.lathe([[0.0, -0.32], [0.16, -0.3], [0.18, -0.18], [0.14, -0.1], [0.0, -0.1]], 18, 10), c.mat("plastic", `c${i}`), { parent: hanger });
      c.add(c.cone(0.18, 0.1, 14), c.mat("plastic", `c${i}`), { parent: hanger, position: [0, -0.02, 0] });
      cabins.push(hanger);
    }
    // The wheel turns; each cabin turns back so it hangs upright.
    const turn = spin("w", [wheel], "z", 16);
    const counter = new THREE.AnimationClip("c", 16, cabins.map((cab) => rotationTrack(cab, "z", 16, (p) => -p * Math.PI * 2, 16)));
    c.clip(combine("turn", [turn, counter]));
  },
};

export const buildingBrick: ToyDefinition = {
  id: "building-brick",
  name: t("Clicky building brick", "قطعة بناء متشابكة", "לבנת בנייה מתחברת"),
  group: "building",
  heightCm: 2,
  tags: ["building", "bricks", "construction"],
  budget: [1200, 3000, 9000],
  variants: [
    { key: "red", name: t("Red", "أحمر", "אדום"), colors: { brick: "#e03131" } },
    { key: "blue", name: t("Blue", "أزرق", "כחול"), colors: { brick: "#1c7ed6" } },
    { key: "yellow", name: t("Yellow", "أصفر", "צהוב"), colors: { brick: "#fcc419" } },
    { key: "green", name: t("Green", "أخضر", "ירוק"), colors: { brick: "#2f9e44" } },
    { key: "white", name: t("White", "أبيض", "לבן"), colors: { brick: "#f8f9fa" } },
  ],
  build(c) {
    const m = c.mat("plastic", "brick");
    c.add(c.box(2.0, 0.9, 1.0, 0.06), m, { position: [0, 0.45, 0] });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      c.add(c.roundCylinder(0.15, 0.18, 0.04, 20), m, { position: [-0.75 + i * 0.5, 0.99, -0.25 + j * 0.5] });
    }
  },
};

export const beachBall: ToyDefinition = {
  id: "beach-ball",
  name: t("Beach ball", "كرة الشاطئ", "כדור חוף"),
  group: "outdoor",
  heightCm: 40,
  tags: ["ball", "outdoor", "summer", "sports"],
  budget: [1500, 5000, 16000],
  variants: [{ key: "classic", name: t("Classic stripes", "خطوط كلاسيكية", "פסים קלאסיים"), colors: { a: "#e03131", b: "#ffffff", c: "#1c7ed6", d: "#ffffff", e: "#fcc419", f: "#ffffff", cap: "#f8f9fa" } }],
  build(c) {
    const ball = c.part("ball", { position: [0, 0.5, 0] });
    const slots = ["a", "b", "c", "d", "e", "f"];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.SphereGeometry(0.5, c.seg(8, 3), c.seg(24, 8), (i / 6) * Math.PI * 2, Math.PI / 3, 0.08, Math.PI - 0.16);
      c.add(g, c.mat("plastic", slots[i]!), { parent: ball });
    }
    for (const s of [-1, 1]) c.add(c.roundCylinder(0.06, 0.02, 0.008, 16), c.mat("plastic", "cap"), { parent: ball, position: [0, s * 0.495, 0] });
    c.clip(spin("roll", [ball], "x", 1.6));
  },
};

export const kickBall: ToyDefinition = {
  id: "kick-ball",
  name: t("Bouncy play ball", "كرة لعب نطّاطة", "כדור משחק קופצני"),
  group: "outdoor",
  heightCm: 22,
  tags: ["ball", "outdoor", "sports"],
  budget: [1500, 5000, 16000],
  variants: [
    { key: "stars", name: t("Star stripes", "خطوط ونجوم", "פסים וכוכבים"), colors: { ball: "#4dabf7", band: "#ffd43b" } },
    { key: "berry", name: t("Berry", "توتي", "פטל"), colors: { ball: "#f06595", band: "#ffffff" } },
  ],
  build(c) {
    const ball = c.part("ball", { position: [0, 0.5, 0] });
    c.add(c.sphere(0.5, 32, 24), c.mat("rubber", "ball"), { parent: ball });
    for (const r of [0, Math.PI / 2]) c.add(c.torus(0.5, 0.025, 48, 6), c.mat("rubber", "band"), { parent: ball, rotation: [r, 0, 0] });
    c.clip(combine("bounce", [bob("b", ball, 0.4, 0.8)]));
  },
};

export const kidsBike: ToyDefinition = {
  id: "balance-bike",
  name: t("Balance bike", "دراجة توازن", "אופני איזון"),
  group: "outdoor",
  heightCm: 55,
  tags: ["bike", "outdoor", "ride-on", "gross-motor", "protective-gear"],
  budget: [4000, 14000, 40000],
  variants: [
    { key: "mint", name: t("Mint", "نعناعي", "מנטה"), colors: { frame: "#20c997", seat: "#343a40", grip: "#ff6b6b", tyre: "#2b2b30", hub: "#f1f3f5" } },
    { key: "red", name: t("Red", "أحمر", "אדום"), colors: { frame: "#e03131", seat: "#212529", grip: "#ffd43b", tyre: "#2b2b30", hub: "#f1f3f5" } },
  ],
  build(c) {
    const frame = c.mat("paint", "frame");
    const front = c.wheel("wheel-front", 0.36, 0.1, [0, 0.36, 0.75]);
    const back = c.wheel("wheel-back", 0.36, 0.1, [0, 0.36, -0.75]);
    c.add(c.tube([[0, 0.36, -0.75], [0, 0.7, -0.2], [0, 0.8, 0.45]], 0.045), frame, {});
    c.add(c.tube([[0, 0.36, 0.75], [0, 0.8, 0.55], [0, 1.08, 0.5]], 0.04), frame, {});
    c.add(c.tube([[-0.32, 1.1, 0.48], [0.32, 1.1, 0.48]], 0.03), c.mat("metal", "#adb5bd"), {});
    for (const s of [-1, 1]) c.add(c.capsule(0.04, 0.12, 10), c.mat("rubber", "grip"), { position: [s * 0.36, 1.1, 0.48], rotation: [0, 0, Math.PI / 2] });
    c.add(c.tube([[0, 0.7, -0.25], [0, 0.88, -0.3]], 0.03), c.mat("metal", "#adb5bd"), {});
    c.add(c.ellipsoid(0.12, 0.05, 0.22, 16, 10), c.mat("matte", "seat"), { position: [0, 0.92, -0.32] });
    c.clip(spin("ride", [front, back], "x", 0.8));
  },
};

export const playSlide: ToyDefinition = {
  id: "play-slide",
  name: t("Toddler slide", "زحليقة للصغار", "מגלשה לפעוטות"),
  group: "outdoor",
  heightCm: 90,
  tags: ["slide", "outdoor", "gross-motor", "adult-supervision"],
  budget: [3000, 10000, 30000],
  variants: [{ key: "sunny", name: t("Sunny", "مشمس", "שמשי"), colors: { slide: "#fcc419", frame: "#1c7ed6", step: "#e03131" } }],
  build(c) {
    const frame = c.mat("plastic", "frame");
    for (const s of [-1, 1]) c.add(c.tube([[s * 0.3, 0, -0.8], [s * 0.3, 1.2, -0.55]], 0.05), frame, {});
    for (let i = 1; i <= 4; i++) {
      const u = i / 5;
      c.add(c.box(0.6, 0.06, 0.16, 0.025), c.mat("plastic", "step"), { position: [0, u * 1.2, -0.8 + u * 0.25] });
    }
    c.add(c.box(0.7, 0.08, 0.4, 0.04), c.mat("plastic", "step"), { position: [0, 1.22, -0.45] });
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      pts.push(new THREE.Vector2(-0.3 + u * 1.7, 1.2 - (u < 0.85 ? Math.pow(u / 0.85, 1.4) * 1.12 : 1.12)));
    }
    const shape = new THREE.Shape();
    shape.moveTo(-0.33, 0);
    shape.lineTo(-0.33, 0.14);
    shape.lineTo(-0.27, 0.14);
    shape.quadraticCurveTo(-0.27, 0.03, 0, 0.03);
    shape.quadraticCurveTo(0.27, 0.03, 0.27, 0.14);
    shape.lineTo(0.33, 0.14);
    shape.lineTo(0.33, 0);
    shape.closePath();
    const path = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(0, p.y, p.x)));
    const g = new THREE.ExtrudeGeometry(shape, { steps: c.seg(40, 12), extrudePath: path, bevelEnabled: false });
    c.add(g, c.mat("plastic", "slide"), {});
  },
};

export const toyHouse: ToyDefinition = {
  id: "toy-house",
  name: t("Little town house", "بيت البلدة الصغير", "בית עירוני קטן"),
  group: "world",
  heightCm: 14,
  tags: ["house", "town", "world"],
  budget: [1500, 6000, 20000],
  variants: [
    { key: "peach", name: t("Peach", "خوخي", "אפרסק"), colors: { wall: "#ffd8a8", roof: "#e8590c", door: "#1c7ed6", trim: "#ffffff" } },
    { key: "sky", name: t("Sky", "سماوي", "שמיים"), colors: { wall: "#d0ebff", roof: "#e03131", door: "#2f9e44", trim: "#ffffff" } },
    { key: "lemon", name: t("Lemon", "ليموني", "לימון"), colors: { wall: "#fff3bf", roof: "#1c7ed6", door: "#e64980", trim: "#ffffff" } },
    { key: "mint", name: t("Mint", "نعناعي", "מנטה"), colors: { wall: "#c3fae8", roof: "#7048e8", door: "#f76707", trim: "#ffffff" } },
  ],
  build(c) {
    c.add(c.box(1.0, 0.9, 0.9, 0.06), c.mat("clay", "wall"), { position: [0, 0.45, 0] });
    const roof = prism(c, 1.2, 0.6, 1.04, 0.04);
    roof.rotateY(Math.PI / 2);
    c.add(roof, c.mat("clay", "roof"), { position: [0, 0.9, 0] });
    c.add(c.box(0.16, 0.36, 0.16, 0.03), c.mat("clay", "roof"), { position: [0.28, 1.25, -0.2] });
    c.add(c.box(0.26, 0.42, 0.04, 0.04), c.mat("clay", "door"), { position: [0, 0.21, 0.46] });
    for (const s of [-1, 1]) c.add(c.box(0.2, 0.2, 0.03, 0.03), c.mat("glow", "#fff3bf"), { position: [s * 0.3, 0.6, 0.46] });
    for (const s of [-1, 1]) c.add(c.box(0.03, 0.2, 0.22, 0.03), c.mat("glow", "#fff3bf"), { position: [s * 0.51, 0.55, 0] });
  },
};

export const lollipopTree: ToyDefinition = {
  id: "lollipop-tree",
  name: t("Round toy tree", "شجرة لعبة مستديرة", "עץ צעצוע עגול"),
  group: "world",
  heightCm: 12,
  tags: ["tree", "world", "nature"],
  budget: [600, 2500, 8000],
  variants: [
    { key: "spring", name: t("Spring", "ربيعي", "אביב"), colors: { leaf: "#69db7c", trunk: "#a8703e" } },
    { key: "autumn", name: t("Autumn", "خريفي", "סתיו"), colors: { leaf: "#ffa94d", trunk: "#8a5a3b" } },
    { key: "blossom", name: t("Blossom", "مزهر", "פריחה"), colors: { leaf: "#faa2c1", trunk: "#8a5a3b" } },
  ],
  build(c) {
    c.add(c.cylinder(0.07, 0.1, 0.6, 12), c.mat("wood", "trunk"), { position: [0, 0.3, 0], surface: "grain" });
    c.add(c.sphere(0.42, 24, 16), c.mat("clay", "leaf"), { position: [0, 0.9, 0] });
    if (c.detail > 0) for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      c.add(c.sphere(0.2, 14, 10), c.mat("clay", "leaf"), { position: [Math.cos(a) * 0.3, 0.8 + i * 0.1, Math.sin(a) * 0.3] });
    }
  },
};

export const pineTree: ToyDefinition = {
  id: "pine-tree",
  name: t("Toy pine tree", "شجرة صنوبر", "עץ אורן"),
  group: "world",
  heightCm: 16,
  tags: ["tree", "world", "nature"],
  budget: [400, 1600, 6000],
  variants: [{ key: "forest", name: t("Forest", "غابة", "יער"), colors: { leaf: "#2f9e44", trunk: "#8a5a3b" } }],
  build(c) {
    c.add(c.cylinder(0.06, 0.08, 0.3, 10), c.mat("wood", "trunk"), { position: [0, 0.15, 0], surface: "grain" });
    for (let i = 0; i < 3; i++) c.add(c.cone(0.42 - i * 0.1, 0.5, 18), c.mat("clay", "leaf"), { position: [0, 0.5 + i * 0.3, 0] });
  },
};

export const cloud: ToyDefinition = {
  id: "cloud",
  name: t("Puffy cloud", "غيمة منفوخة", "ענן תפוח"),
  group: "world",
  heightCm: 20,
  tags: ["cloud", "sky", "world"],
  budget: [800, 3000, 10000],
  variants: [{ key: "white", name: t("White", "أبيض", "לבן"), colors: { cloud: "#ffffff" } }, { key: "dusk", name: t("Dusk", "غسق", "דמדומים"), colors: { cloud: "#ffe3ec" } }],
  build(c) {
    const m = c.mat("clay", "cloud");
    const puffs: [number, number, number, number][] = [[0, 0.42, 0, 0.42], [-0.48, 0.3, 0.05, 0.3], [0.5, 0.32, 0, 0.32], [0.2, 0.6, -0.05, 0.3], [-0.22, 0.55, 0.08, 0.26]];
    for (const [x, y, z, r] of puffs) c.add(c.sphere(r, 20, 14), m, { position: [x, y, z] });
    c.add(c.box(1.4, 0.2, 0.6, 0.1), m, { position: [0, 0.12, 0] });
  },
};

export const balloon: ToyDefinition = {
  id: "balloon",
  name: t("Party balloon", "بالون حفلة", "בלון מסיבה"),
  group: "decor",
  heightCm: 60,
  tags: ["balloon", "party", "decor", "balloons"],
  budget: [800, 3000, 10000],
  variants: [
    { key: "red", name: t("Red", "أحمر", "אדום"), colors: { rubber: "#fa5252", string: "#f8f9fa" } },
    { key: "yellow", name: t("Yellow", "أصفر", "צהוב"), colors: { rubber: "#fcc419", string: "#f8f9fa" } },
    { key: "blue", name: t("Blue", "أزرق", "כחול"), colors: { rubber: "#339af0", string: "#f8f9fa" } },
    { key: "green", name: t("Green", "أخضر", "ירוק"), colors: { rubber: "#51cf66", string: "#f8f9fa" } },
    { key: "pink", name: t("Pink", "وردي", "ורוד"), colors: { rubber: "#f783ac", string: "#f8f9fa" } },
    { key: "violet", name: t("Violet", "بنفسجي", "סגול"), colors: { rubber: "#9775fa", string: "#f8f9fa" } },
  ],
  build(c) {
    const b = c.part("balloon", { position: [0, 1.3, 0] });
    c.add(c.lathe([[0.0, -0.42], [0.12, -0.38], [0.3, -0.2], [0.36, 0.08], [0.3, 0.34], [0.0, 0.44]], 28, 18), c.mat("plastic", "rubber"), { parent: b });
    c.add(c.cone(0.05, 0.08, 10), c.mat("plastic", "rubber"), { parent: b, position: [0, -0.45, 0], rotation: [Math.PI, 0, 0] });
    c.add(c.tube([[0, -0.48, 0], [0.04, -0.8, 0.02], [-0.03, -1.1, -0.01], [0.02, -1.3, 0]], 0.006, false, 4), c.mat("matte", "string"), { parent: b });
    c.clip(combine("float", [bob("b", b, 0.05, 3.2), swing("s", [{ node: b, axis: "z", angle: 0.06 }], 4.1)]));
  },
};

export const hotAirBalloon: ToyDefinition = {
  id: "hot-air-balloon",
  name: t("Hot-air balloon", "منطاد هواء ساخن", "כדור פורח"),
  group: "world",
  heightCm: 30,
  tags: ["sky", "world", "decor"],
  budget: [2000, 8000, 24000],
  variants: [{ key: "rainbow", name: t("Rainbow", "قوس قزح", "קשת"), colors: { g0: "#fa5252", g1: "#fcc419", g2: "#51cf66", g3: "#339af0", basket: "#c58f5a" } }],
  build(c) {
    const profile: [number, number][] = [[0.0, 0.0], [0.2, 0.04], [0.48, 0.4], [0.62, 0.9], [0.5, 1.3], [0.0, 1.46]];
    const pts = profile.map(([x, y]) => new THREE.Vector2(x, y));
    const smooth = new THREE.SplineCurve(pts).getPoints(c.seg(20, 8));
    const gores = 8;
    for (let i = 0; i < gores; i++) {
      const g = new THREE.LatheGeometry(smooth, c.seg(4, 2), (i / gores) * Math.PI * 2, Math.PI * 2 / gores);
      c.add(g, c.mat("fabric", `g${i % 4}`), { position: [0, 0.55, 0] });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      c.add(c.tube([[Math.cos(a) * 0.18, 0.58, Math.sin(a) * 0.18], [Math.cos(a) * 0.14, 0.26, Math.sin(a) * 0.14]], 0.008, false, 4), c.mat("matte", "#495057"), {});
    }
    c.add(c.box(0.3, 0.24, 0.3, 0.05), c.mat("wood", "basket"), { position: [0, 0.12, 0], surface: "grain" });
  },
};

export const star: ToyDefinition = {
  id: "star",
  name: t("Shiny star", "نجمة لامعة", "כוכב נוצץ"),
  group: "decor",
  heightCm: 12,
  tags: ["star", "decor", "sky"],
  budget: [600, 2000, 6000],
  variants: [{ key: "gold", name: t("Gold", "ذهبي", "זהב"), colors: { star: "#ffd43b" } }, { key: "silver", name: t("Silver", "فضي", "כסף"), colors: { star: "#e9ecef" } }, { key: "pink", name: t("Pink", "وردي", "ורוד"), colors: { star: "#faa2c1" } }],
  build(c) {
    const s = c.part("star", { position: [0, 0.5, 0] });
    c.add(c.extrude(starShape(5, 0.5, 0.22, 0.45), 0.16, 0.07), c.mat("paint", "star"), { parent: s });
    c.clip(spin("twinkle", [s], "y", 3));
  },
};

export const heartBalloon: ToyDefinition = {
  id: "heart-balloon",
  name: t("Heart balloon", "بالون قلب", "בלון לב"),
  group: "decor",
  heightCm: 55,
  tags: ["balloon", "party", "decor", "balloons"],
  budget: [800, 3000, 10000],
  variants: [{ key: "red", name: t("Red", "أحمر", "אדום"), colors: { rubber: "#f03e3e", string: "#f8f9fa" } }, { key: "pink", name: t("Pink", "وردي", "ורוד"), colors: { rubber: "#f783ac", string: "#f8f9fa" } }],
  build(c) {
    const b = c.part("balloon", { position: [0, 1.2, 0] });
    c.add(c.extrude(heartShape(0.4), 0.22, 0.1), c.mat("paint", "rubber"), { parent: b });
    c.add(c.tube([[0, -0.38, 0], [0.04, -0.7, 0.02], [-0.03, -1.0, -0.01], [0.02, -1.2, 0]], 0.006, false, 4), c.mat("matte", "string"), { parent: b });
    c.clip(bob("float", b, 0.05, 3));
  },
};

export const bunting: ToyDefinition = {
  id: "bunting",
  name: t("Party bunting", "زينة الأعلام", "שרשרת דגלים"),
  group: "decor",
  heightCm: 20,
  tags: ["decor", "party", "shop"],
  budget: [800, 3000, 9000],
  variants: [{ key: "rainbow", name: t("Rainbow", "قوس قزح", "קשת"), colors: { f0: "#fa5252", f1: "#fcc419", f2: "#51cf66", f3: "#339af0", f4: "#f783ac", cord: "#f8f9fa" } }],
  build(c) {
    const n = 9;
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      pts.push([-2 + u * 4, 1 - Math.sin(u * Math.PI) * 0.4, 0]);
    }
    c.add(c.tube(pts, 0.012, false, 4), c.mat("matte", "cord"), {});
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i]!;
      const [x2, y2] = pts[i + 1]!;
      const mx = (x + x2) / 2, my = (y + y2) / 2;
      const flag = new THREE.Shape();
      flag.moveTo(-0.17, 0);
      flag.lineTo(0.17, 0);
      flag.lineTo(0, -0.38);
      flag.closePath();
      const g = c.extrude(flag, 0.01, 0.006);
      c.add(g, c.mat("fabric", `f${i % 5}`), { position: [mx, my, 0], rotation: [0, 0, Math.atan2(y2 - y, x2 - x)] });
    }
  },
};

export const lampPost: ToyDefinition = {
  id: "lamp-post",
  name: t("Toy street lamp", "عمود إنارة لعبة", "פנס רחוב צעצוע"),
  group: "world",
  heightCm: 18,
  tags: ["town", "world", "decor"],
  budget: [600, 2400, 8000],
  variants: [{ key: "green", name: t("Park green", "أخضر الحديقة", "ירוק פארק"), colors: { post: "#2b8a3e", light: "#fff3bf" } }, { key: "black", name: t("Classic", "كلاسيكي", "קלאסי"), colors: { post: "#343a40", light: "#ffec99" } }],
  build(c) {
    c.add(c.roundCylinder(0.16, 0.08, 0.03, 16), c.mat("metal", "post"), { position: [0, 0.04, 0] });
    c.add(c.cylinder(0.035, 0.05, 1.5, 12), c.mat("metal", "post"), { position: [0, 0.8, 0] });
    c.add(c.sphere(0.15, 16, 12), c.mat("glow", "light"), { position: [0, 1.7, 0] });
    c.add(c.cone(0.2, 0.14, 16), c.mat("metal", "post"), { position: [0, 1.88, 0] });
  },
};

export const shopAwning: ToyDefinition = {
  id: "shop-awning",
  name: t("Toy shop front", "واجهة محل الألعاب", "חזית חנות צעצועים"),
  group: "decor",
  heightCm: 26,
  tags: ["shop", "town", "decor"],
  budget: [2000, 8000, 24000],
  variants: [{ key: "candy", name: t("Candy stripes", "خطوط الحلوى", "פסי ממתקים"), colors: { wall: "#fff4e6", s1: "#ff6b6b", s2: "#ffffff", door: "#4dabf7", sign: "#fcc419" } }],
  build(c) {
    c.add(c.box(1.6, 1.3, 0.9, 0.05), c.mat("clay", "wall"), { position: [0, 0.65, 0] });
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      const g = c.box(1.6 / stripes, 0.04, 0.5, 0.015);
      c.add(g, c.mat("fabric", i % 2 ? "s2" : "s1"), { position: [-0.8 + (i + 0.5) * (1.6 / stripes), 1.0, 0.65], rotation: [0.45, 0, 0] });
      c.add(c.sphere(0.1, 10, 8), c.mat("fabric", i % 2 ? "s2" : "s1"), { position: [-0.8 + (i + 0.5) * (1.6 / stripes), 0.88, 0.88], scale: [1, 0.6, 0.6] });
    }
    c.add(c.box(1.0, 0.24, 0.06, 0.05), c.mat("plastic", "sign"), { position: [0, 1.4, 0.46] });
    c.add(c.box(0.36, 0.6, 0.04, 0.03), c.mat("plastic", "door"), { position: [-0.4, 0.3, 0.46] });
    c.add(c.box(0.6, 0.46, 0.04, 0.03), c.mat("glass", "#cfe8ff"), { position: [0.3, 0.45, 0.46] });
    c.add(c.sphere(0.1, 14, 10), c.mat("plastic", "s1"), { position: [0.2, 0.36, 0.38] });
    c.add(c.box(0.16, 0.16, 0.16, 0.03), c.mat("plastic", "door"), { position: [0.42, 0.34, 0.38] });
  },
};

export const WORLD_TOYS = [dollhouse, miniKitchen, toyCastle, giftBox, ferrisWheel, buildingBrick, beachBall, kickBall, kidsBike, playSlide, toyHouse, lollipopTree, pineTree, cloud, balloon, hotAirBalloon, star, heartBalloon, bunting, lampPost, shopAwning];
void swing;
