import * as THREE from "three";
import { bob, combine, hinge, positionTrack, spin, swing } from "../clips";
import type { BuildContext, ToyDefinition } from "../core";
import { puzzleShape, starShape } from "../core";
import { glyphGeometry } from "../glyphs";

/** Robots and space toys, learning toys, baby toys and musical toys. */
const t = (en: string, ar: string, he: string) => ({ en, ar, he });

export const toyRobot: ToyDefinition = {
  id: "toy-robot",
  name: t("Bolt the friendly robot", "بولت الروبوت الودود", "בולט הרובוט החביב"),
  group: "space",
  heightCm: 26,
  tags: ["robot", "technology", "batteries"],
  budget: [4000, 14000, 40000],
  variants: [
    { key: "mint", name: t("Mint", "نعناعي", "מנטה"), colors: { shell: "#63e6be", dark: "#2b3a55", panel: "#f8f9fa", light: "#4dabf7", accent: "#ff6b6b" } },
    { key: "tangerine", name: t("Tangerine", "يوسفي", "מנדרינה"), colors: { shell: "#ffa94d", dark: "#343a40", panel: "#fff4e6", light: "#69db7c", accent: "#5c7cfa" } },
    { key: "silver", name: t("Moon silver", "فضي قمري", "כסף ירח"), colors: { shell: "#ced4da", dark: "#1c2541", panel: "#ffffff", light: "#ff8787", accent: "#ffd43b" } },
  ],
  build(c) {
    const shell = c.mat("plastic", "shell");
    const dark = c.mat("plastic", "dark");
    const torso = c.part("torso", { position: [0, 0.88, 0] });
    c.add(c.box(0.72, 0.62, 0.48, 0.14), shell, { parent: torso });
    c.add(c.box(0.44, 0.34, 0.06, 0.05), c.mat("plastic", "panel"), { parent: torso, position: [0, 0.02, 0.24] });
    const lights = ["light", "accent", "#ffd43b"];
    lights.forEach((l, i) => c.add(c.sphere(0.04, 10, 8), c.mat("glow", l), { parent: torso, position: [-0.12 + i * 0.12, 0.08, 0.28] }));
    c.add(c.box(0.3, 0.06, 0.04, 0.02), dark, { parent: torso, position: [0, -0.07, 0.28] });
    const head = c.part("head", { position: [0, 1.48, 0], explode: [0, 0.4, 0], label: t("Head", "الرأس", "ראש") });
    c.add(c.roundCylinder(0.08, 0.1, 0.02, 16), c.mat("metal", "#adb5bd"), { parent: head, position: [0, -0.24, 0] });
    c.add(c.box(0.62, 0.44, 0.48, 0.16), shell, { parent: head });
    c.add(c.box(0.5, 0.24, 0.06, 0.08), dark, { parent: head, position: [0, 0.03, 0.23] });
    for (const s of [-1, 1]) {
      c.add(c.sphere(0.065, 14, 10), c.mat("glow", "light"), { parent: head, position: [s * 0.13, 0.04, 0.27], scale: [1, 1, 0.5] });
      c.add(c.roundCylinder(0.07, 0.06, 0.02, 16), c.mat("plastic", "accent"), { parent: head, position: [s * 0.33, 0, 0], rotation: [0, 0, Math.PI / 2] });
    }
    c.smile([0, -0.1, 0.27], 0.06, 0.012, "light", head);
    const antenna = c.part("antenna", { parent: head, position: [0, 0.22, 0] });
    c.add(c.tube([[0, 0, 0], [0, 0.16, 0], [0.04, 0.24, 0]], 0.016, false, 6), c.mat("metal", "#adb5bd"), { parent: antenna });
    c.add(c.sphere(0.05, 12, 8), c.mat("glow", "accent"), { parent: antenna, position: [0.04, 0.26, 0] });
    const arms = [-1, 1].map((s) => {
      const shoulder = c.part(`arm-${s < 0 ? "l" : "r"}`, { parent: torso, position: [s * 0.42, 0.18, 0], rotation: [0, 0, s * 0.2], explode: [s * 0.4, 0, 0] });
      c.add(c.sphere(0.09, 14, 10), dark, { parent: shoulder });
      c.add(c.capsule(0.07, 0.18, 12), shell, { parent: shoulder, position: [0, -0.17, 0] });
      const elbow = c.part(`forearm-${s < 0 ? "l" : "r"}`, { parent: shoulder, position: [0, -0.32, 0] });
      c.add(c.sphere(0.07, 12, 8), dark, { parent: elbow });
      c.add(c.capsule(0.065, 0.16, 12), shell, { parent: elbow, position: [0, -0.15, 0] });
      for (const k of [-1, 1]) c.add(c.box(0.04, 0.12, 0.08, 0.018), dark, { parent: elbow, position: [k * 0.05, -0.33, 0], rotation: [0, 0, k * 0.25] });
      return { shoulder, elbow };
    });
    for (const s of [-1, 1]) {
      c.add(c.capsule(0.09, 0.22, 12), dark, { position: [s * 0.18, 0.36, 0] });
      c.add(c.box(0.24, 0.14, 0.34, 0.06), shell, { position: [s * 0.18, 0.07, 0.04] });
    }
    c.clip(combine("wave", [swing("s", [{ node: arms[1]!.shoulder, axis: "z", angle: 0.9 }], 1.4), swing("e", [{ node: arms[1]!.elbow, axis: "z", angle: 0.5, phase: 0.12 }], 1.4), swing("h", [{ node: head, axis: "z", angle: 0.1, phase: 0.25 }], 1.4)]));
    c.clip(spin("antenna", [antenna], "y", 1.2));
    void arms;
  },
};

export const roverBot: ToyDefinition = {
  id: "rover-bot",
  name: t("Rolly the rover bot", "رولي الروبوت المتجوّل", "רולי הרובוט הנוסע"),
  group: "space",
  heightCm: 14,
  tags: ["robot", "technology", "coding", "batteries"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "berry", name: t("Berry", "توتي", "פטל"), colors: { shell: "#f06595", visor: "#1c2541", eye: "#63e6be", tyre: "#2b2b30", hub: "#ffd43b" } },
    { key: "ocean", name: t("Ocean", "محيطي", "אוקיינוס"), colors: { shell: "#4dabf7", visor: "#1c2541", eye: "#ffd43b", tyre: "#2b2b30", hub: "#ff8787" } },
  ],
  build(c) {
    c.add(c.sphere(0.5, 32, 24), c.mat("plastic", "shell"), { position: [0, 0.66, 0], scale: [1, 0.92, 1] });
    c.add(c.ellipsoid(0.36, 0.2, 0.2, 24, 14), c.mat("plastic", "visor"), { position: [0, 0.78, 0.36] });
    for (const s of [-1, 1]) c.add(c.capsule(0.045, 0.06, 10), c.mat("glow", "eye"), { position: [s * 0.12, 0.8, 0.53] });
    const wheels = [-1, 1].map((s) => c.wheel(`wheel-${s > 0 ? "l" : "r"}`, 0.26, 0.16, [s * 0.5, 0.26, 0]));
    c.add(c.box(0.3, 0.05, 0.16, 0.02), c.mat("plastic", "visor"), { position: [0, 0.32, 0.4] });
    const ear = c.part("sensor", { position: [0, 1.12, 0] });
    c.add(c.roundCylinder(0.1, 0.05, 0.02, 16), c.mat("plastic", "hub"), { parent: ear });
    c.add(c.sphere(0.04, 10, 8), c.mat("glow", "eye"), { parent: ear, position: [0, 0.05, 0] });
    c.clip(combine("roll", [spin("w", wheels, "x", 0.8), spin("s", [ear], "y", 2)]));
  },
};

export const rocket: ToyDefinition = {
  id: "rocket",
  name: t("Moon rocket", "صاروخ القمر", "טיל ירח"),
  group: "space",
  heightCm: 30,
  tags: ["rocket", "space", "science"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "classic", name: t("Classic", "كلاسيكي", "קלאסי"), colors: { body: "#f8f9fa", nose: "#f03e3e", fin: "#f03e3e", glass: "#74c0fc", ring: "#ffd43b" } },
    { key: "galaxy", name: t("Galaxy", "مجرّة", "גלקסיה"), colors: { body: "#5f3dc4", nose: "#ffd43b", fin: "#20c997", glass: "#e7f5ff", ring: "#f783ac" } },
  ],
  build(c) {
    c.add(c.lathe([[0.0, 0.3], [0.28, 0.32], [0.38, 0.6], [0.42, 1.2], [0.38, 1.7], [0.0, 1.72]], 32, 20), c.mat("plastic", "body"), {});
    c.add(c.lathe([[0.0, 1.69], [0.38, 1.7], [0.3, 2.0], [0.14, 2.24], [0.0, 2.32]], 32, 14), c.mat("plastic", "nose"), {});
    c.add(c.torus(0.4, 0.035, 32, 8), c.mat("plastic", "ring"), { position: [0, 1.66, 0], rotation: [Math.PI / 2, 0, 0] });
    c.add(c.torus(0.16, 0.04, 24, 8), c.mat("metal", "#dee2e6"), { position: [0, 1.25, 0.4], rotation: [0.1, 0, 0] });
    c.add(c.sphere(0.13, 20, 14), c.mat("glass", "glass"), { position: [0, 1.25, 0.37], scale: [1, 1, 0.5] });
    const fin = new THREE.Shape();
    fin.moveTo(0, 0);
    fin.lineTo(0.42, -0.1);
    fin.quadraticCurveTo(0.5, 0.25, 0.1, 0.7);
    fin.lineTo(0, 0.7);
    for (let i = 0; i < 3; i++) {
      const g = c.extrude(fin, 0.06, 0.025);
      g.translate(0.34, 0.32, 0);
      g.rotateY((i * Math.PI * 2) / 3 + Math.PI / 2);
      c.add(g, c.mat("plastic", "fin"), {});
    }
    c.add(c.lathe([[0.12, 0.32], [0.2, 0.2], [0.26, 0.05], [0.0, 0.05]], 24, 10), c.mat("metal", "#adb5bd"), {});
    const flame = c.part("flame", { position: [0, 0.05, 0] });
    const fg = c.lathe([[0.0, 0], [0.18, -0.06], [0.14, -0.3], [0.0, -0.55]], 18, 10);
    c.add(fg, c.mat("glow", "#ffa94d"), { parent: flame, castShadow: false });
    c.add(c.lathe([[0.0, 0], [0.1, -0.04], [0.06, -0.24], [0.0, -0.36]], 14, 8), c.mat("glow", "#fff3bf"), { parent: flame, castShadow: false });
    c.clip(new THREE.AnimationClip("launch", 0.6, [positionTrack(flame, 0.6, (p) => [0, Math.sin(p * Math.PI * 4) * 0.015, 0])]));
  },
};

export const flyingSaucer: ToyDefinition = {
  id: "flying-saucer",
  name: t("Flying saucer", "صحن طائر", "צלחת מעופפת"),
  group: "space",
  heightCm: 10,
  tags: ["space", "spaceship"],
  budget: [2500, 9000, 26000],
  variants: [
    { key: "lime", name: t("Lime", "ليموني", "ליים"), colors: { hull: "#a9e34b", dome: "#d0ebff", light: "#ff6b6b", alien: "#69db7c" } },
    { key: "violet", name: t("Violet", "بنفسجي", "סגול"), colors: { hull: "#9775fa", dome: "#e5dbff", light: "#ffd43b", alien: "#ffa8a8" } },
  ],
  build(c) {
    const ship = c.part("ship", { position: [0, 0.3, 0] });
    c.add(c.lathe([[0.0, -0.18], [0.5, -0.14], [1.0, 0.0], [0.6, 0.12], [0.0, 0.14]], 40, 14), c.mat("paint", "hull"), { parent: ship });
    c.add(c.sphere(0.42, 28, 14, ), c.mat("glass", "dome"), { parent: ship, position: [0, 0.12, 0], scale: [1, 0.9, 1] });
    c.add(c.sphere(0.16, 16, 12), c.mat("clay", "alien"), { parent: ship, position: [0, 0.28, 0] });
    c.eyes([0, 0.3, 0.13], 0.06, 0.035, ship);
    const n = c.detail === 0 ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      c.add(c.sphere(0.055, 10, 8), c.mat("glow", "light"), { parent: ship, position: [Math.cos(a) * 0.82, 0.03, Math.sin(a) * 0.82] });
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      c.add(c.tube([[Math.cos(a) * 0.3, -0.12, Math.sin(a) * 0.3], [Math.cos(a) * 0.48, -0.3, Math.sin(a) * 0.48]], 0.03), c.mat("metal", "#adb5bd"), { parent: ship });
    }
    c.clip(combine("hover", [bob("b", ship, 0.06, 2.4), spin("s", [ship], "y", 6)]));
  },
};

function letterBlock(c: BuildContext, faces: string[], top: string) {
  const s = 1;
  c.add(c.box(s, s, s, 0.09), c.mat("wood", "wood"), { position: [0, s / 2, 0], surface: "grain" });
  const slots = ["a", "b", "c", "d"];
  const dirs: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  faces.forEach((ch, i) => {
    const [x, z] = dirs[i]!;
    const g = glyphGeometry(c, ch, 0.56, 0.05);
    g.rotateY(Math.atan2(x, z));
    c.add(g, c.mat("plastic", slots[i]!), { position: [x * (s / 2 + 0.005), s / 2, z * (s / 2 + 0.005)] });
    const frame = c.box(0.8, 0.8, 0.03, 0.04);
    frame.rotateY(Math.atan2(x, z));
    c.add(frame, c.mat("wood", "panel"), { position: [x * (s / 2), s / 2, z * (s / 2)], surface: "grain" });
  });
  const star = c.extrude(starShape(5, 0.3, 0.13, 0.4), 0.06, 0.025);
  star.rotateX(-Math.PI / 2);
  c.add(star, c.mat("plastic", top), { position: [0, s + 0.02, 0] });
}

const BLOCK_COLORS = { wood: "#e9c38f", panel: "#f6e2c2", a: "#e03131", b: "#1c7ed6", c: "#2f9e44", d: "#f59f00", star: "#fcc419" };

export const alphabetBlock: ToyDefinition = {
  id: "alphabet-block",
  name: t("Alphabet block", "مكعب الحروف", "קוביית אותיות"),
  group: "learning",
  heightCm: 5,
  tags: ["letters", "wood", "learning", "language"],
  budget: [4000, 12000, 36000],
  variants: [
    { key: "latin", name: t("A B C D", "A B C D", "A B C D"), colors: BLOCK_COLORS, options: { letters: "ABCD" } },
    { key: "arabic", name: t("Arabic letters", "حروف عربية", "אותיות ערביות"), colors: BLOCK_COLORS, options: { letters: "ابتث" } },
    { key: "hebrew", name: t("Hebrew letters", "حروف عبرية", "אותיות עבריות"), colors: BLOCK_COLORS, options: { letters: "אבגד" } },
    { key: "xyz", name: t("W X Y Z", "W X Y Z", "W X Y Z"), colors: BLOCK_COLORS, options: { letters: "WXYZ" } },
  ],
  build(c) {
    letterBlock(c, [...c.opt("letters", "ABCD")], "star");
  },
};

export const numberBlock: ToyDefinition = {
  id: "number-block",
  name: t("Counting block", "مكعب العدّ", "קוביית ספירה"),
  group: "learning",
  heightCm: 5,
  tags: ["numbers", "wood", "learning"],
  budget: [3000, 12000, 36000],
  variants: [
    { key: "1234", name: t("1 2 3 4", "١ ٢ ٣ ٤", "1 2 3 4"), colors: { ...BLOCK_COLORS, a: "#7048e8", b: "#f76707", c: "#0ca678", d: "#e64980" }, options: { digits: "1234" } },
    { key: "5678", name: t("5 6 7 8", "٥ ٦ ٧ ٨", "5 6 7 8"), colors: { ...BLOCK_COLORS, a: "#1c7ed6", b: "#e03131", c: "#f59f00", d: "#2f9e44" }, options: { digits: "5678" } },
    { key: "9012", name: t("9 0 1 2", "٩ ٠ ١ ٢", "9 0 1 2"), colors: BLOCK_COLORS, options: { digits: "9012" } },
  ],
  build(c) {
    letterBlock(c, [...c.opt("digits", "1234")], "c");
  },
};

export const woodenPuzzle: ToyDefinition = {
  id: "wooden-puzzle",
  name: t("Four-piece wooden puzzle", "لغز خشبي من أربع قطع", "פאזל עץ ארבעה חלקים"),
  group: "learning",
  heightCm: 3,
  tags: ["puzzle", "wood", "learning"],
  budget: [3000, 10000, 30000],
  variants: [{ key: "rainbow", name: t("Rainbow", "قوس قزح", "קשת"), colors: { wood: "#e2b984", a: "#ff6b6b", b: "#4dabf7", c: "#ffd43b", d: "#69db7c" } }],
  build(c) {
    c.add(c.box(2.4, 0.16, 2.4, 0.06), c.mat("wood", "wood"), { position: [0, 0.08, 0], surface: "grain" });
    const edges: [number, number, number, number][] = [[0, 1, -1, 0], [0, 0, 1, -1], [1, -1, 0, 0], [-1, 1, 0, 0]];
    const at: [number, number][] = [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]];
    const slots = ["a", "b", "c", "d"];
    at.forEach(([x, z], i) => {
      const lifted = i === 1;
      const piece = c.part(`piece-${i + 1}`, { position: [x, lifted ? 0.5 : 0.24, -z], rotation: lifted ? [0.3, 0.4, 0.1] : [0, 0, 0], explode: [x * 0.6, 0.5, -z * 0.6] });
      const g = c.extrude(puzzleShape(1, edges[i]!), 0.16, 0.035);
      g.rotateX(-Math.PI / 2);
      c.add(g, c.mat("wood", slots[i]!), { parent: piece, surface: "grain" });
      c.add(c.sphere(0.09, 12, 8), c.mat("wood", "wood"), { parent: piece, position: [0, 0.14, 0], scale: [1, 0.6, 1], surface: "grain" });
    });
    const p = c.parts.find((x) => x.name.endsWith("piece-2"));
    void p;
  },
};

export const stackingRings: ToyDefinition = {
  id: "stacking-rings",
  name: t("Rainbow stacking rings", "حلقات قوس قزح للتكديس", "טבעות קשת להשחלה"),
  group: "baby",
  heightCm: 20,
  tags: ["baby", "stacking", "wood", "colours"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "rainbow", name: t("Rainbow", "قوس قزح", "קשת"), colors: { wood: "#e9c38f", r0: "#e03131", r1: "#f76707", r2: "#fcc419", r3: "#40c057", r4: "#228be6", top: "#7048e8" } },
    { key: "pastel", name: t("Pastel", "باستيل", "פסטל"), colors: { wood: "#f1dcc0", r0: "#ffc9c9", r1: "#ffd8a8", r2: "#fff3bf", r3: "#d3f9d8", r4: "#d0ebff", top: "#e5dbff" } },
  ],
  build(c) {
    c.add(c.roundCylinder(0.62, 0.16, 0.06, 32), c.mat("wood", "wood"), { position: [0, 0.08, 0], surface: "grain" });
    c.add(c.cylinder(0.1, 0.12, 1.5, 16), c.mat("wood", "wood"), { position: [0, 0.9, 0], surface: "grain" });
    let y = 0.24;
    const rings = [0, 1, 2, 3, 4].map((i) => {
      const R = 0.5 - i * 0.065;
      const r = 0.15 - i * 0.012;
      const ring = c.part(`ring-${i}`, { position: [0, y + r * 0.8, 0], explode: [0, 0.25 + i * 0.25, 0] });
      const g = c.torus(R - r, r, 36, 16);
      g.rotateX(Math.PI / 2);
      g.scale(1, 0.8, 1);
      c.add(g, c.mat("wood", `r${i}`), { parent: ring, surface: "grain" });
      y += r * 1.6;
      return ring;
    });
    const top = c.part("top", { position: [0, y + 0.16, 0], explode: [0, 1.6, 0] });
    c.add(c.sphere(0.2, 24, 16), c.mat("wood", "top"), { parent: top, surface: "grain" });
    c.clip(
      new THREE.AnimationClip(
        "stack",
        3,
        [...rings, top].map((r, i) => positionTrack(r, 3, (p) => {
          const k = Math.max(0, Math.min(1, (p * 3 - i * 0.25) / 0.6));
          const drop = 1 - (1 - k) * (1 - k);
          return [0, (1 - drop) * 1.4, 0];
        }, 30)),
      ),
    );
  },
};

export const activityCube: ToyDefinition = {
  id: "activity-cube",
  name: t("Bead maze activity cube", "مكعب الأنشطة مع متاهة الخرز", "קוביית פעילות עם מבוך חרוזים"),
  group: "learning",
  heightCm: 30,
  tags: ["wood", "learning", "baby", "fine-motor"],
  budget: [5000, 16000, 48000],
  variants: [{ key: "classic", name: t("Classic", "كلاسيكي", "קלאסי"), colors: { wood: "#e9c38f", side: "#74c0fc", side2: "#ffa8a8", wire1: "#e03131", wire2: "#1c7ed6", wire3: "#2f9e44", b1: "#fcc419", b2: "#f06595", b3: "#7048e8", b4: "#20c997" } }],
  build(c) {
    c.add(c.box(1.2, 1.0, 1.2, 0.08), c.mat("wood", "wood"), { position: [0, 0.5, 0], surface: "grain" });
    c.add(c.box(1.0, 0.8, 0.03, 0.03), c.mat("wood", "side"), { position: [0, 0.5, 0.6], surface: "grain" });
    c.add(c.box(0.03, 0.8, 1.0, 0.03), c.mat("wood", "side2"), { position: [0.6, 0.5, 0], surface: "grain" });
    // Gears on the front
    for (const [x, y, r, col] of [[-0.22, 0.62, 0.17, "b1"], [0.12, 0.42, 0.13, "b2"], [0.3, 0.7, 0.09, "b3"]] as const) {
      const gear = new THREE.Shape();
      const teeth = Math.round(r * 60);
      for (let i = 0; i <= teeth * 2; i++) {
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const rr = i % 2 === 0 ? r : r * 0.82;
        if (i === 0) gear.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else gear.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.add(c.extrude(gear, 0.05, 0.012), c.mat("plastic", col), { position: [x, y, 0.64] });
      c.add(c.cylinder(0.03, 0.03, 0.08, 10), c.mat("wood", "wood"), { position: [x, y, 0.66], rotation: [Math.PI / 2, 0, 0] });
    }
    // Abacus on the side
    for (let row = 0; row < 3; row++) {
      const y = 0.3 + row * 0.2;
      c.add(c.tube([[0.64, y, -0.4], [0.64, y, 0.4]], 0.012, false, 6), c.mat("metal", "#ced4da"), {});
      for (let k = 0; k < 4; k++) c.add(c.sphere(0.06, 12, 8), c.mat("wood", `b${((row + k) % 4) + 1}`), { position: [0.66, y, -0.3 + k * 0.14 + (row % 2) * 0.1], scale: [1, 1, 0.8], surface: "grain" });
    }
    // Bead maze wires on top
    const wires: [number, number, number][][] = [
      [[-0.4, 1.0, -0.3], [-0.35, 1.55, -0.2], [0.0, 1.75, 0.0], [0.3, 1.4, 0.2], [0.4, 1.0, 0.3]],
      [[-0.4, 1.0, 0.3], [-0.2, 1.4, 0.35], [0.1, 1.5, -0.1], [0.35, 1.25, -0.35], [0.4, 1.0, -0.3]],
      [[0.0, 1.0, -0.45], [0.05, 1.3, -0.3], [-0.15, 1.6, 0.1], [0.0, 1.3, 0.4], [0.05, 1.0, 0.45]],
    ];
    wires.forEach((w, i) => {
      c.add(c.tube(w, 0.022, false, 6), c.mat("metal", `wire${i + 1}`), {});
      const curve = new THREE.CatmullRomCurve3(w.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.2);
      for (let k = 0; k < 3; k++) {
        const p = curve.getPointAt(0.2 + k * 0.28 + i * 0.04);
        c.add(c.sphere(0.075, 14, 10), c.mat("wood", `b${((i + k) % 4) + 1}`), { position: [p.x, p.y, p.z], surface: "grain" });
      }
    });
  },
};

export const boardGame: ToyDefinition = {
  id: "board-game",
  name: t("Snakes and ladders style board game", "لعبة لوحية بالسلالم", "משחק לוח עם סולמות"),
  group: "learning",
  heightCm: 6,
  tags: ["board-game", "family", "numbers"],
  budget: [5000, 16000, 44000],
  variants: [{ key: "classic", name: t("Classic", "كلاسيكي", "קלאסי"), colors: { board: "#fff9db", edge: "#1c7ed6", t1: "#ff8787", t2: "#74c0fc", t3: "#8ce99a", t4: "#ffe066", p1: "#e03131", p2: "#1c7ed6", p3: "#2f9e44", p4: "#f59f00", ladder: "#c58f5a", die: "#ffffff" } }],
  build(c) {
    c.add(c.box(2.4, 0.1, 2.4, 0.04), c.mat("plastic", "edge"), { position: [0, 0.05, 0] });
    c.add(c.box(2.24, 0.04, 2.24, 0.015), c.mat("matte", "board"), { position: [0, 0.11, 0] });
    const n = c.detail === 0 ? 5 : 6;
    const cell = 2.1 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      c.add(new THREE.BoxGeometry(cell * 0.92, 0.02, cell * 0.92), c.mat("matte", `t${((i + j) % 4) + 1}`), { position: [-1.05 + cell * (i + 0.5), 0.135, -1.05 + cell * (j + 0.5)] });
    }
    const ladder = c.mat("wood", "ladder");
    for (const s of [-1, 1]) c.add(c.tube([[-0.5 + s * 0.08, 0.17, 0.6], [0.4 + s * 0.08, 0.17, -0.5]], 0.025, false, 6), ladder, { surface: "grain" });
    for (let k = 1; k < 6; k++) {
      const u = k / 6;
      const x = -0.5 + u * 0.9, z = 0.6 - u * 1.1;
      c.add(c.tube([[x - 0.08, 0.17, z], [x + 0.08, 0.17, z]], 0.018, false, 6), ladder, { surface: "grain" });
    }
    c.add(c.tube([[0.7, 0.17, 0.8], [0.3, 0.17, 0.4], [0.75, 0.17, 0.0], [0.3, 0.17, -0.4], [0.6, 0.17, -0.8]], 0.05, false, 8), c.mat("plastic", "p3"), {});
    for (let i = 0; i < 4; i++) {
      const pawn = c.part(`pawn-${i + 1}`, { position: [-0.9 + i * 0.22, 0.14, 0.9], explode: [0, 0.5, 0] });
      c.add(c.lathe([[0.0, 0], [0.1, 0], [0.09, 0.04], [0.04, 0.16], [0.05, 0.22], [0.0, 0.3]], 18, 10), c.mat("plastic", `p${i + 1}`), { parent: pawn });
    }
    const die = c.part("die", { position: [0.85, 0.27, 0.85], rotation: [0.3, 0.5, 0.1], explode: [0, 0.6, 0] });
    c.add(c.box(0.26, 0.26, 0.26, 0.05), c.mat("plastic", "die"), { parent: die });
    const pip = c.mat("matte", "#212529");
    const faces: [number, number, number, number][][] = [
      [[0, 0, 0.131, 1]],
      [[-0.06, 0.06, -0.131, 1], [0.06, -0.06, -0.131, 1]],
    ];
    for (const face of faces) for (const [x, y, z] of face) c.add(c.sphere(0.025, 8, 6), pip, { parent: die, position: [x, y, z], scale: [1, 1, 0.4] });
    for (const [x, z] of [[-0.06, -0.06], [0, 0], [0.06, 0.06]] as const) c.add(c.sphere(0.025, 8, 6), pip, { parent: die, position: [x, 0.131, z], scale: [1, 0.4, 1] });
    c.clip(new THREE.AnimationClip("roll", 1.2, [positionTrack(die, 1.2, (p) => [0, Math.sin(p * Math.PI) * 0.4, 0]), ...spin("x", [die], "x", 1.2, 2).tracks]));
  },
};

export const shapeSorter: ToyDefinition = {
  id: "shape-sorter",
  name: t("Shape sorter box", "صندوق فرز الأشكال", "קופסת התאמת צורות"),
  group: "baby",
  heightCm: 16,
  tags: ["baby", "shapes", "wood", "problem-solving"],
  budget: [3000, 12000, 34000],
  variants: [{ key: "classic", name: t("Classic", "كلاسيكي", "קלאסי"), colors: { wood: "#e9c38f", lid: "#4dabf7", s1: "#e03131", s2: "#fcc419", s3: "#2f9e44", s4: "#7048e8" } }],
  build(c) {
    c.add(c.box(1.2, 0.9, 1.2, 0.08), c.mat("wood", "wood"), { position: [0, 0.45, 0], surface: "grain" });
    const lid = c.part("lid", { position: [0, 0.94, 0], explode: [0, 0.4, 0] });
    c.add(c.box(1.24, 0.1, 1.24, 0.04), c.mat("wood", "lid"), { parent: lid, surface: "grain" });
    const holes = [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]] as const;
    for (const [x, z] of holes) c.add(c.box(0.3, 0.02, 0.3, 0.01), c.mat("matte", "#2b2b30"), { parent: lid, position: [x, 0.05, z] });
    const shapes = [
      { geo: c.extrude(starShape(5, 0.16, 0.07, 0.3), 0.16, 0.03), slot: "s1" },
      { geo: c.cylinder(0.14, 0.14, 0.16, 20), slot: "s2" },
      { geo: c.box(0.26, 0.16, 0.26, 0.04), slot: "s3" },
      { geo: c.extrude(starShape(3, 0.18, 0.09, 0.2), 0.16, 0.03), slot: "s4" },
    ];
    shapes.forEach((s, i) => {
      const p = c.part(`shape-${i + 1}`, { position: [-0.9 + i * 0.6, 0.1, 1.0], explode: [0, 0.4, 0.3] });
      if (s.geo.type === "ExtrudeGeometry") s.geo.rotateX(-Math.PI / 2);
      c.add(s.geo, c.mat("wood", s.slot), { parent: p, surface: "grain" });
    });
    c.clip(hinge("open", lid, "x", -0.6, 2.4, 0.15));
  },
};

export const babyRattle: ToyDefinition = {
  id: "baby-rattle",
  name: t("Bead rattle", "خشخيشة بالخرز", "רעשן חרוזים"),
  group: "baby",
  heightCm: 14,
  tags: ["baby", "rattle", "sensory", "wood"],
  budget: [2500, 8000, 24000],
  variants: [{ key: "pastel", name: t("Pastel", "باستيل", "פסטל"), colors: { wood: "#f1dcc0", ring: "#ffc9c9", b1: "#d0ebff", b2: "#d3f9d8", b3: "#fff3bf", b4: "#e5dbff" } }],
  build(c) {
    c.add(c.cylinder(0.08, 0.1, 0.7, 16), c.mat("wood", "wood"), { position: [0, 0.35, 0], surface: "grain" });
    c.add(c.sphere(0.12, 16, 12), c.mat("wood", "wood"), { position: [0, 0.05, 0], surface: "grain" });
    const head = c.part("head", { position: [0, 1.0, 0] });
    const ring = c.torus(0.32, 0.06, 36, 12);
    c.add(ring, c.mat("wood", "ring"), { parent: head, surface: "grain" });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      c.add(c.sphere(0.09, 14, 10), c.mat("wood", `b${(i % 4) + 1}`), { parent: head, position: [Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0], surface: "grain" });
    }
    c.clip(swing("shake", [{ node: head, axis: "z", angle: 0.25 }], 0.6));
  },
};

export const rockingHorse: ToyDefinition = {
  id: "rocking-horse",
  name: t("Rocking horse", "حصان هزّاز", "סוס נדנדה"),
  group: "baby",
  heightCm: 55,
  tags: ["wood", "ride-on", "baby", "gross-motor"],
  budget: [4000, 14000, 40000],
  variants: [
    { key: "classic", name: t("Classic", "كلاسيكي", "קלאסי"), colors: { wood: "#d9a066", body: "#f8f0e3", mane: "#8a4b2a", saddle: "#e03131", rocker: "#a8703e" } },
    { key: "unicorn", name: t("Unicorn", "يونيكورن", "חד־קרן"), colors: { wood: "#e9c38f", body: "#fff0f6", mane: "#b197fc", saddle: "#4dabf7", rocker: "#c58f5a" }, options: { horn: "1" } },
  ],
  build(c) {
    const horse = c.part("horse", { position: [0, 0, 0] });
    const body = c.mat("wood", "body");
    c.add(c.capsule(0.3, 0.9, 20), body, { parent: horse, position: [0, 1.25, 0], rotation: [Math.PI / 2, 0, 0], surface: "grain" });
    c.add(c.taper([[0, 1.35, 0.55], [0, 1.75, 0.75], [0, 1.95, 0.85]], (u) => 0.22 - u * 0.05, 14), body, { parent: horse, surface: "grain" });
    c.add(c.ellipsoid(0.2, 0.2, 0.3, 18, 12), body, { parent: horse, position: [0, 2.0, 0.95], surface: "grain" });
    c.add(c.ellipsoid(0.16, 0.14, 0.2, 16, 10), body, { parent: horse, position: [0, 1.9, 1.18], surface: "grain" });
    for (const s of [-1, 1]) c.add(c.sphere(0.025, 8, 6), c.mat("matte", "#3b2a1e"), { parent: horse, position: [s * 0.06, 1.92, 1.37] });
    c.eyes([0, 2.07, 1.08], 0.15, 0.04, horse);
    for (const s of [-1, 1]) c.add(c.cone(0.06, 0.16, 10), body, { parent: horse, position: [s * 0.1, 2.24, 0.86], surface: "grain" });
    // The unicorn variant gets a spiral horn in the mane colour.
    if (c.opt("horn", "") === "1") c.add(c.cone(0.05, 0.3, 12), c.mat("plastic", "mane"), { parent: horse, position: [0, 2.3, 1.02], rotation: [0.5, 0, 0] });
    for (let i = 0; i < 6; i++) c.add(c.sphere(0.08, 12, 8), c.mat("fabric", "mane"), { parent: horse, position: [0, 1.62 + i * 0.07, 0.55 + i * 0.06], scale: [0.7, 1, 1] });
    c.add(c.taper([[0, 1.3, -0.7], [0, 1.1, -0.95], [0, 0.85, -1.05]], (u) => 0.1 - u * 0.06, 10), c.mat("fabric", "mane"), { parent: horse });
    c.add(c.box(0.66, 0.08, 0.5, 0.04), c.mat("fabric", "saddle"), { parent: horse, position: [0, 1.56, -0.05] });
    for (const s of [-1, 1]) for (const z of [0.38, -0.38]) c.add(c.tube([[s * 0.16, 1.15, z * 0.85], [s * 0.34, 0.14, z * 1.05]], 0.065, false, 10), c.mat("wood", "wood"), { parent: horse, surface: "grain" });
    c.add(c.tube([[-0.28, 1.95, 0.9], [0.28, 1.95, 0.9]], 0.03), c.mat("wood", "wood"), { parent: horse, surface: "grain" });
    for (const s of [-1, 1]) {
      const rail: [number, number, number][] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 4 - 1;
        rail.push([s * 0.34, 0.08 + u * u * 0.28, u * 0.95]);
      }
      c.add(c.tube(rail, 0.07, false, 10), c.mat("wood", "rocker"), { parent: horse, surface: "grain" });
    }
    for (const z of [0.38, -0.38]) c.add(c.tube([[-0.34, 0.12, z], [0.34, 0.12, z]], 0.04), c.mat("wood", "rocker"), { parent: horse, surface: "grain" });
    c.clip(swing("rock", [{ node: horse, axis: "x", angle: 0.14 }], 2));
  },
};

export const xylophone: ToyDefinition = {
  id: "xylophone",
  name: t("Rainbow xylophone", "إكسيليفون قوس قزح", "קסילופון קשת"),
  group: "music",
  heightCm: 7,
  tags: ["music", "baby", "sensory"],
  budget: [3000, 10000, 30000],
  variants: [{ key: "rainbow", name: t("Rainbow", "قوس قزح", "קשת"), colors: { wood: "#e2b984", k0: "#e03131", k1: "#f76707", k2: "#fcc419", k3: "#40c057", k4: "#15aabf", k5: "#228be6", k6: "#7048e8", k7: "#e64980", mallet: "#f1dcc0" } }],
  build(c) {
    const wood = c.mat("wood", "wood");
    for (const s of [-1, 1]) c.add(c.box(1.9, 0.14, 0.12, 0.04), wood, { position: [0, 0.12, s * 0.42], rotation: [0, s * -0.12, 0], surface: "grain" });
    for (let i = 0; i < 8; i++) {
      const len = 1.05 - i * 0.07;
      c.add(c.box(0.18, 0.08, len, 0.03), c.mat("metal", `k${i}`), { position: [-0.82 + i * 0.235, 0.24, 0] });
      for (const s of [-1, 1]) c.add(c.sphere(0.025, 8, 6), c.mat("metal", "#dee2e6"), { position: [-0.82 + i * 0.235, 0.29, s * (len / 2 - 0.08)] });
    }
    const mallet = c.part("mallet", { position: [0.4, 0.5, 0.75], rotation: [0, 0.6, 0], explode: [0, 0.4, 0.3] });
    c.add(c.cylinder(0.025, 0.025, 0.9, 8), c.mat("wood", "mallet"), { parent: mallet, position: [0, 0, 0], rotation: [Math.PI / 2, 0, 0], surface: "grain" });
    c.add(c.sphere(0.09, 14, 10), c.mat("wood", "k0"), { parent: mallet, position: [0, 0, -0.45], surface: "grain" });
    c.clip(swing("play", [{ node: mallet, axis: "x", angle: 0.35 }], 0.5));
  },
};

export const toyDrum: ToyDefinition = {
  id: "toy-drum",
  name: t("Marching drum", "طبلة الاستعراض", "תוף מצעד"),
  group: "music",
  heightCm: 18,
  tags: ["music", "drum"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "red", name: t("Royal red", "أحمر ملكي", "אדום מלכותי"), colors: { shell: "#e03131", rim: "#ffd43b", head: "#fff9f0", cord: "#ffffff", stick: "#e2b984" } },
    { key: "blue", name: t("Navy", "كحلي", "כחול כהה"), colors: { shell: "#1c3d8c", rim: "#f8f9fa", head: "#fff9f0", cord: "#ffd43b", stick: "#e2b984" } },
  ],
  build(c) {
    c.add(c.cylinder(0.6, 0.6, 0.7, 40), c.mat("paint", "shell"), { position: [0, 0.45, 0] });
    for (const y of [0.1, 0.8]) {
      c.add(c.torus(0.61, 0.05, 40, 10), c.mat("plastic", "rim"), { position: [0, y, 0], rotation: [Math.PI / 2, 0, 0] });
    }
    c.add(c.cylinder(0.58, 0.58, 0.02, 40), c.mat("matte", "head"), { position: [0, 0.81, 0] });
    const n = c.detail === 0 ? 6 : 10;
    const zig: [number, number, number][] = [];
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      zig.push([Math.cos(a) * 0.615, i % 2 === 0 ? 0.14 : 0.76, Math.sin(a) * 0.615]);
    }
    c.add(c.tube(zig, 0.015, true, 6), c.mat("fabric", "cord"), {});
    const sticks = [-1, 1].map((s) => {
      const st = c.part(`stick-${s > 0 ? "r" : "l"}`, { position: [s * 0.3, 1.0, 0.2], rotation: [0.4, s * 0.4, 0], explode: [s * 0.3, 0.4, 0] });
      c.add(c.cylinder(0.025, 0.03, 0.9, 8), c.mat("wood", "stick"), { parent: st, rotation: [Math.PI / 2, 0, 0], position: [0, 0, -0.1], surface: "grain" });
      c.add(c.sphere(0.05, 10, 8), c.mat("wood", "stick"), { parent: st, position: [0, 0, 0.36], surface: "grain" });
      return st;
    });
    c.clip(swing("beat", sticks.map((s, i) => ({ node: s, axis: "x" as const, angle: 0.3, phase: i * 0.5 })), 0.5));
  },
};

export const toyGuitar: ToyDefinition = {
  id: "toy-guitar",
  name: t("Little guitar", "غيتار صغير", "גיטרה קטנה"),
  group: "music",
  heightCm: 52,
  tags: ["music", "guitar"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "cherry", name: t("Cherry", "كرزي", "דובדבן"), colors: { body: "#e8590c", top: "#ffd8a8", neck: "#a8703e", hole: "#2b1d14", peg: "#f8f9fa", string: "#dee2e6" } },
    { key: "sky", name: t("Sky", "سماوي", "שמיים"), colors: { body: "#339af0", top: "#d0ebff", neck: "#c58f5a", hole: "#1b2435", peg: "#ffd43b", string: "#dee2e6" } },
  ],
  build(c) {
    const body = new THREE.Shape();
    body.moveTo(0, -0.95);
    body.bezierCurveTo(0.62, -0.95, 0.66, -0.25, 0.38, -0.05);
    body.bezierCurveTo(0.5, 0.15, 0.48, 0.6, 0, 0.6);
    body.bezierCurveTo(-0.48, 0.6, -0.5, 0.15, -0.38, -0.05);
    body.bezierCurveTo(-0.66, -0.25, -0.62, -0.95, 0, -0.95);
    c.add(c.extrude(body, 0.26, 0.05), c.mat("paint", "body"), { position: [0, 0.98, 0] });
    c.add(c.extrude(body, 0.02, 0.01), c.mat("wood", "top"), { position: [0, 0.98, 0.16], scale: [0.94, 0.94, 1], surface: "grain" });
    c.add(c.cylinder(0.17, 0.17, 0.02, 28), c.mat("matte", "hole"), { position: [0, 1.15, 0.18], rotation: [Math.PI / 2, 0, 0] });
    c.add(c.torus(0.18, 0.02, 28, 6), c.mat("plastic", "peg"), { position: [0, 1.15, 0.18] });
    c.add(c.box(0.16, 1.2, 0.08, 0.03), c.mat("wood", "neck"), { position: [0, 2.1, 0.12], surface: "grain" });
    c.add(c.box(0.26, 0.32, 0.08, 0.05), c.mat("wood", "neck"), { position: [0, 2.82, 0.12], surface: "grain" });
    for (let i = 0; i < 4; i++) c.add(c.cylinder(0.03, 0.03, 0.1, 8), c.mat("plastic", "peg"), { position: [(i < 2 ? -1 : 1) * 0.16, 2.74 + (i % 2) * 0.14, 0.12], rotation: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 4; i++) c.add(c.cylinder(0.006, 0.006, 2.0, 4), c.mat("metal", "string"), { position: [-0.045 + i * 0.03, 1.8, 0.2] });
    c.add(c.box(0.3, 0.05, 0.05, 0.02), c.mat("wood", "neck"), { position: [0, 0.72, 0.18], surface: "grain" });
  },
};

export const spinningTop: ToyDefinition = {
  id: "spinning-top",
  name: t("Spinning top", "دوّامة", "סביבון"),
  group: "outdoor",
  heightCm: 9,
  tags: ["wood", "classic", "spin"],
  budget: [1500, 6000, 18000],
  variants: [{ key: "stripes", name: t("Stripes", "مخطّط", "פסים"), colors: { wood: "#e9c38f", a: "#e03131", b: "#1c7ed6", c: "#fcc419" } }],
  build(c) {
    const top = c.part("top", { position: [0, 0, 0] });
    c.add(c.lathe([[0.0, 0.0], [0.08, 0.06], [0.5, 0.38], [0.56, 0.5], [0.3, 0.62], [0.0, 0.64]], 36, 20), c.mat("wood", "wood"), { parent: top, surface: "grain" });
    for (const [y, slot] of [[0.4, "a"], [0.5, "b"], [0.58, "c"]] as const) {
      const r = y === 0.5 ? 0.565 : y === 0.4 ? 0.52 : 0.43;
      c.add(c.torus(r, 0.022, 40, 6), c.mat("plastic", slot), { parent: top, position: [0, y, 0], rotation: [Math.PI / 2, 0, 0] });
    }
    c.add(c.cylinder(0.05, 0.06, 0.4, 12), c.mat("wood", "wood"), { parent: top, position: [0, 0.82, 0], surface: "grain" });
    c.add(c.sphere(0.07, 12, 8), c.mat("plastic", "a"), { parent: top, position: [0, 1.04, 0] });
    c.clip(spin("spin", [top], "y", 0.5));
  },
};

export const LEARNING_TOYS = [toyRobot, roverBot, rocket, flyingSaucer, alphabetBlock, numberBlock, woodenPuzzle, stackingRings, activityCube, boardGame, shapeSorter, babyRattle, rockingHorse, xylophone, toyDrum, toyGuitar, spinningTop];
