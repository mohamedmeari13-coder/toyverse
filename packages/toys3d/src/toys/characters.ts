import { bob, breathe, combine, swing } from "../clips";
import type { ToyDefinition } from "../core";

/** Plush toys, dolls, toy animals and dinosaurs: the library's characters. */
const t = (en: string, ar: string, he: string) => ({ en, ar, he });

export const teddyBear: ToyDefinition = {
  id: "teddy-bear",
  name: t("Teddy bear", "دبدوب", "דובי"),
  group: "plush",
  heightCm: 32,
  tags: ["plush", "bear", "baby", "soft"],
  budget: [4000, 14000, 40000],
  variants: [
    { key: "honey", name: t("Honey", "عسلي", "דבש"), colors: { fur: "#c98b52", belly: "#f1d4ab", bow: "#e2425b", nose: "#3a2622" } },
    { key: "cocoa", name: t("Cocoa", "كاكاو", "קקאו"), colors: { fur: "#86593a", belly: "#d9b48c", bow: "#2f8fd8", nose: "#24160f" } },
    { key: "snow", name: t("Snow", "ثلجي", "שלג"), colors: { fur: "#f1ede6", belly: "#fde3e6", bow: "#58b26b", nose: "#4a3a3a" } },
    { key: "rose", name: t("Rose", "وردي", "ורוד"), colors: { fur: "#f2b6c6", belly: "#fff0f3", bow: "#8d5cd6", nose: "#5a3040" } },
  ],
  build(c) {
    const fur = c.mat("plush", "fur");
    const belly = c.mat("plush", "belly");
    const torso = c.part("torso", { position: [0, 0.62, 0], label: t("Body", "الجسم", "גוף") });
    c.add(c.ellipsoid(0.42, 0.5, 0.37, 32, 24), fur, { parent: torso, surface: "fuzz" });
    c.add(c.ellipsoid(0.27, 0.33, 0.12, 24, 16), belly, { parent: torso, position: [0, -0.05, 0.29], surface: "fuzz" });

    const head = c.part("head", { position: [0, 1.3, 0.02], explode: [0, 0.5, 0], label: t("Head", "الرأس", "ראש") });
    c.add(c.sphere(0.36, 32, 24), fur, { parent: head, surface: "fuzz" });
    c.add(c.ellipsoid(0.17, 0.13, 0.12, 20, 14), belly, { parent: head, position: [0, -0.09, 0.29], surface: "fuzz" });
    c.add(c.ellipsoid(0.065, 0.045, 0.045, 14, 10), c.mat("plastic", "nose"), { parent: head, position: [0, -0.03, 0.41] });
    c.eyes([0, 0.07, 0.3], 0.13, 0.05, head);
    c.smile([0, -0.13, 0.405], 0.045, 0.009, "nose", head);
    for (const s of [-1, 1]) {
      const ear = c.part(`ear-${s < 0 ? "l" : "r"}`, { parent: head, position: [s * 0.27, 0.26, -0.02], rotation: [0, 0, -s * 0.3] });
      c.add(c.ellipsoid(0.13, 0.13, 0.07, 18, 12), fur, { parent: ear, surface: "fuzz" });
      c.add(c.ellipsoid(0.08, 0.08, 0.03, 14, 10), belly, { parent: ear, position: [0, -0.01, 0.05] });
    }
    // Bow tie
    const bow = c.mat("fabric", "bow");
    for (const s of [-1, 1]) c.add(c.cone(0.08, 0.16, 14), bow, { position: [s * 0.08, 1.0, 0.31], rotation: [0, 0, (s * Math.PI) / 2] });
    c.add(c.sphere(0.045, 12, 10), bow, { position: [0, 1.0, 0.33] });

    const arms = [-1, 1].map((s) => {
      const arm = c.part(`arm-${s < 0 ? "l" : "r"}`, { position: [s * 0.36, 0.95, 0.02], rotation: [0, 0, s * 0.55], explode: [s * 0.5, 0, 0], label: t("Arm", "الذراع", "יד") });
      c.add(c.capsule(0.11, 0.3, 16), fur, { parent: arm, position: [0, -0.22, 0], surface: "fuzz" });
      c.add(c.ellipsoid(0.07, 0.07, 0.03, 12, 8), belly, { parent: arm, position: [0, -0.4, 0.09] });
      return arm;
    });
    for (const s of [-1, 1]) {
      const leg = c.part(`leg-${s < 0 ? "l" : "r"}`, { position: [s * 0.21, 0.24, 0.12], rotation: [-1.35, 0, s * 0.12], explode: [s * 0.3, -0.2, 0.3] });
      c.add(c.capsule(0.14, 0.2, 16), fur, { parent: leg, position: [0, 0.12, 0], surface: "fuzz" });
      c.add(c.ellipsoid(0.1, 0.1, 0.03, 14, 10), belly, { parent: leg, position: [0, 0.27, 0], rotation: [Math.PI / 2, 0, 0] });
    }
    c.clip(breathe("breathe", torso, 0.035, 3.4));
    c.clip(swing("wave", [{ node: arms[1]!, axis: "z", angle: 0.55 }, { node: head, axis: "z", angle: 0.06, phase: 0.25 }], 1.6));
    c.clip(combine("idle", [breathe("b", torso, 0.03, 3.4), swing("h", [{ node: head, axis: "y", angle: 0.12 }], 3.4)]));
  },
};

export const bunny: ToyDefinition = {
  id: "bunny-plush",
  name: t("Bunny", "أرنوب", "ארנבון"),
  group: "plush",
  heightCm: 30,
  tags: ["plush", "rabbit", "animal", "baby"],
  budget: [4000, 12000, 36000],
  variants: [
    { key: "cream", name: t("Cream", "كريمي", "שמנת"), colors: { fur: "#f4ead8", inner: "#f6b8c4", nose: "#e06a85" } },
    { key: "grey", name: t("Cloud grey", "رمادي", "אפור"), colors: { fur: "#c9c7cf", inner: "#f3c2cf", nose: "#c45272" } },
    { key: "mint", name: t("Mint", "نعناعي", "מנטה"), colors: { fur: "#bfe8d6", inner: "#fff3f6", nose: "#e06a85" } },
  ],
  build(c) {
    const fur = c.mat("plush", "fur");
    const inner = c.mat("plush", "inner");
    const body = c.part("torso", { position: [0, 0.42, 0] });
    c.add(c.lathe([[0, -0.4], [0.36, -0.34], [0.42, -0.05], [0.3, 0.26], [0.0, 0.38]], 32, 20), fur, { parent: body, surface: "fuzz" });
    c.add(c.sphere(0.12, 16, 12), c.mat("plush", "#ffffff"), { parent: body, position: [0, -0.22, -0.38], surface: "fuzz" });
    const head = c.part("head", { position: [0, 0.98, 0.04], explode: [0, 0.45, 0] });
    c.add(c.ellipsoid(0.3, 0.27, 0.28, 28, 20), fur, { parent: head, surface: "fuzz" });
    c.add(c.ellipsoid(0.05, 0.035, 0.03, 12, 8), c.mat("plastic", "nose"), { parent: head, position: [0, -0.04, 0.28] });
    c.eyes([0, 0.05, 0.24], 0.12, 0.045, head);
    for (const s of [-1, 1]) c.add(c.sphere(0.06, 12, 8), c.mat("plush", "inner"), { parent: head, position: [s * 0.17, -0.07, 0.2], scale: [1, 0.7, 0.4] });
    const ears = [-1, 1].map((s) => {
      const ear = c.part(`ear-${s < 0 ? "l" : "r"}`, { parent: head, position: [s * 0.12, 0.2, -0.04], rotation: [-0.15, 0, -s * 0.18], explode: [s * 0.2, 0.4, 0] });
      c.add(c.capsule(0.075, 0.42, 14), fur, { parent: ear, position: [0, 0.27, 0], scale: [1, 1, 0.45], surface: "fuzz" });
      c.add(c.capsule(0.045, 0.34, 12), inner, { parent: ear, position: [0, 0.27, 0.025], scale: [1, 1, 0.25] });
      return ear;
    });
    for (const s of [-1, 1]) {
      c.add(c.capsule(0.07, 0.16, 12), fur, { position: [s * 0.26, 0.62, 0.16], rotation: [0.4, 0, s * 0.35], surface: "fuzz" });
      c.add(c.ellipsoid(0.11, 0.07, 0.19, 16, 10), fur, { position: [s * 0.18, 0.06, 0.2], surface: "fuzz" });
    }
    c.clip(swing("twitch", ears.map((e, i) => ({ node: e, axis: "x" as const, angle: 0.2, phase: i * 0.15 })), 1.2));
    c.clip(breathe("breathe", body, 0.04, 2.6));
  },
};

export const ragDoll: ToyDefinition = {
  id: "rag-doll",
  name: t("Rag doll", "دمية قماشية", "בובת בד"),
  group: "pretend",
  heightCm: 34,
  tags: ["doll", "pretend", "fabric"],
  budget: [4000, 12000, 34000],
  variants: [
    { key: "sunny", name: t("Sunny dress", "فستان مشمس", "שמלה שמשית"), colors: { skin: "#f2c9a6", hair: "#8a4b2a", dress: "#f2b33d", apron: "#fff8ec", shoes: "#c8423d", cheek: "#f08b8b" } },
    { key: "berry", name: t("Berry dress", "فستان توتي", "שמלת פירות יער"), colors: { skin: "#c68c64", hair: "#2a1a14", dress: "#c04a8a", apron: "#fbeef6", shoes: "#3b3a8c", cheek: "#e0787e" } },
    { key: "sea", name: t("Sea dress", "فستان بحري", "שמלת ים"), colors: { skin: "#8d5b3d", hair: "#17110e", dress: "#3a8fc9", apron: "#eef7ff", shoes: "#f0b429", cheek: "#d9707a" } },
    { key: "mint", name: t("Mint dress", "فستان نعناعي", "שמלת מנטה"), colors: { skin: "#fbe0cc", hair: "#e0b25a", dress: "#5fbf98", apron: "#ffffff", shoes: "#e25b7a", cheek: "#f4a0a0" } },
  ],
  build(c) {
    const skin = c.mat("matte", "skin");
    const dress = c.mat("fabric", "dress");
    c.add(c.lathe([[0.0, 0.62], [0.16, 0.6], [0.22, 0.4], [0.36, 0.22], [0.44, 0.02], [0.0, 0.02]], 32, 20), dress, {});
    c.add(c.lathe([[0.0, 0.5], [0.15, 0.48], [0.25, 0.25], [0.3, 0.1], [0.0, 0.1]], 24, 14), c.mat("fabric", "apron"), { position: [0, 0, 0.1], scale: [0.8, 1, 0.45] });
    const head = c.part("head", { position: [0, 0.86, 0], explode: [0, 0.4, 0] });
    c.add(c.sphere(0.24, 28, 20), skin, { parent: head });
    const hair = c.mat("fabric", "hair");
    c.add(c.sphere(0.255, 28, 14), hair, { parent: head, position: [0, 0.03, -0.02], scale: [1, 0.92, 1] });
    c.add(c.sphere(0.2, 20, 12), skin, { parent: head, position: [0, -0.03, 0.08], scale: [1.02, 0.95, 0.9] });
    for (const s of [-1, 1]) {
      c.add(c.sphere(0.11, 14, 10), hair, { parent: head, position: [s * 0.26, -0.05, -0.04] });
      c.add(c.torus(0.04, 0.015, 12, 6), c.mat("plastic", "shoes"), { parent: head, position: [s * 0.24, 0.04, -0.02], rotation: [0, Math.PI / 2, 0] });
      c.add(c.sphere(0.035, 10, 8), c.mat("matte", "cheek"), { parent: head, position: [s * 0.12, -0.07, 0.23], scale: [1, 0.7, 0.3] });
    }
    c.eyes([0, 0.01, 0.235], 0.08, 0.032, head);
    c.smile([0, -0.1, 0.25], 0.035, 0.007, "#9b3d3d", head);
    const arms = [-1, 1].map((s) => {
      const arm = c.part(`arm-${s < 0 ? "l" : "r"}`, { position: [s * 0.17, 0.56, 0], rotation: [0, 0, s * 0.35], explode: [s * 0.4, 0, 0] });
      c.add(c.capsule(0.055, 0.24, 12), dress, { parent: arm, position: [0, -0.12, 0] });
      c.add(c.sphere(0.06, 12, 8), skin, { parent: arm, position: [0, -0.29, 0] });
      return arm;
    });
    for (const s of [-1, 1]) {
      c.add(c.capsule(0.05, 0.12, 10), skin, { position: [s * 0.1, -0.05, 0.02] });
      c.add(c.ellipsoid(0.065, 0.05, 0.1, 12, 8), c.mat("plastic", "shoes"), { position: [s * 0.1, -0.16, 0.05] });
    }
    c.clip(swing("wave", [{ node: arms[1]!, axis: "z", angle: 0.7 }, { node: head, axis: "z", angle: 0.08, phase: 0.2 }], 1.4));
  },
};

export const rubberDuck: ToyDefinition = {
  id: "rubber-duck",
  name: t("Bath duck", "بطة الحمّام", "ברווז אמבטיה"),
  group: "animals",
  heightCm: 10,
  tags: ["duck", "bath", "baby", "animal"],
  budget: [2000, 6000, 18000],
  variants: [
    { key: "yellow", name: t("Sunny yellow", "أصفر", "צהוב"), colors: { body: "#ffcf2e", beak: "#ff8a1f" } },
    { key: "pink", name: t("Bubblegum", "وردي", "ורוד מסטיק"), colors: { body: "#ff9ec7", beak: "#ff7a3a" } },
    { key: "blue", name: t("Splash blue", "أزرق", "כחול"), colors: { body: "#6cc4f5", beak: "#ffb21f" } },
  ],
  build(c) {
    const body = c.mat("plastic", "body");
    c.add(c.ellipsoid(0.55, 0.38, 0.45, 32, 22), body, { position: [0, 0.38, 0] });
    c.add(c.cone(0.22, 0.4, 16), body, { position: [0, 0.62, -0.48], rotation: [-1.1, 0, 0] });
    const head = c.part("head", { position: [0, 0.98, 0.2], explode: [0, 0.4, 0.2] });
    c.add(c.sphere(0.3, 28, 20), body, { parent: head });
    c.add(c.ellipsoid(0.16, 0.06, 0.16, 18, 10), c.mat("plastic", "beak"), { parent: head, position: [0, -0.06, 0.3] });
    c.eyes([0, 0.08, 0.24], 0.13, 0.05, head);
    for (const s of [-1, 1]) c.add(c.ellipsoid(0.12, 0.2, 0.32, 18, 12), body, { position: [s * 0.48, 0.42, -0.05], rotation: [0.3, 0, s * 0.3] });
    c.clip(swing("bob", [{ node: head, axis: "x", angle: 0.12 }], 1.8));
  },
};

export const pullElephant: ToyDefinition = {
  id: "pull-elephant",
  name: t("Pull-along elephant", "فيل للسحب", "פיל משיכה"),
  group: "baby",
  heightCm: 18,
  tags: ["wood", "elephant", "pull-along", "baby", "animal"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "natural", name: t("Natural wood", "خشب طبيعي", "עץ טבעי"), colors: { wood: "#d9b07a", ear: "#f2a3b5", wheel: "#e8504f", hub: "#ffd23f", tyre: "#e8504f" } },
    { key: "sky", name: t("Painted sky", "أزرق مطلي", "שמיים צבועים"), colors: { wood: "#8fc6e8", ear: "#ffd36b", wheel: "#ffffff", hub: "#f06a8a", tyre: "#3f6fb5" } },
  ],
  build(c) {
    const wood = c.mat("wood", "wood");
    c.add(c.ellipsoid(0.5, 0.36, 0.34, 28, 18), wood, { position: [0, 0.62, 0], surface: "grain" });
    const head = c.part("head", { position: [0, 0.82, 0.42], explode: [0, 0.2, 0.4] });
    c.add(c.sphere(0.3, 26, 18), wood, { parent: head, surface: "grain" });
    const trunk = c.part("trunk", { parent: head, position: [0, -0.05, 0.22] });
    c.add(c.taper([[0, 0, 0], [0, -0.15, 0.16], [0, -0.36, 0.2], [0, -0.42, 0.32]], (u) => 0.1 - u * 0.04, 12), wood, { parent: trunk, surface: "grain" });
    for (const s of [-1, 1]) c.add(c.ellipsoid(0.24, 0.22, 0.05, 20, 12), c.mat("wood", "ear"), { parent: head, position: [s * 0.3, 0.02, -0.06], rotation: [0, s * 0.7, 0], surface: "grain" });
    c.eyes([0, 0.08, 0.25], 0.11, 0.035, head);
    c.add(c.box(0.9, 0.08, 0.5, 0.03), wood, { position: [0, 0.27, 0], surface: "grain" });
    for (const [x, z] of [[-0.32, 0.22], [0.32, 0.22], [-0.32, -0.22], [0.32, -0.22]] as const) {
      c.add(c.cylinder(0.08, 0.08, 0.2, 14), wood, { position: [x * 0.9, 0.38, z * 0.7], surface: "grain" });
    }
    const wheels = [-1, 1].flatMap((s) => [-0.3, 0.3].map((z) => c.wheel(`wheel-${s}${z}`, 0.15, 0.08, [s * 0.32, 0.15, z], "tyre", "hub")));
    c.add(c.tube([[0, 0.3, 0.45], [0, 0.22, 0.75], [0, 0.12, 1.05]], 0.012, false, 6), c.mat("fabric", "#c8423d"), {});
    c.add(c.sphere(0.06, 12, 10), c.mat("wood", "hub"), { position: [0, 0.12, 1.05], surface: "grain" });
    c.clip(swing("walk", [{ node: trunk, axis: "x", angle: 0.25 }, { node: head, axis: "z", angle: 0.06 }], 1.4));
    void wheels;
  },
};

export const dinoRex: ToyDefinition = {
  id: "dino-rex",
  name: t("Rex the dinosaur", "ديناصور ريكس", "רקס הדינוזאור"),
  group: "animals",
  heightCm: 24,
  tags: ["dinosaur", "t-rex", "animal"],
  budget: [4000, 14000, 40000],
  variants: [
    { key: "leaf", name: t("Leaf green", "أخضر", "ירוק עלה"), colors: { skin: "#5cb85c", belly: "#d8f0a8", spike: "#f5a623", mouth: "#7a2e2e" } },
    { key: "ember", name: t("Ember orange", "برتقالي", "כתום גחלת"), colors: { skin: "#f07a3a", belly: "#ffe0b0", spike: "#6a3fc1", mouth: "#5a1e1e" } },
    { key: "lagoon", name: t("Lagoon blue", "أزرق", "כחול לגונה"), colors: { skin: "#3fa7c9", belly: "#d4f3ff", spike: "#ffd23f", mouth: "#2b3d6a" } },
  ],
  build(c) {
    const skin = c.mat("clay", "skin");
    const belly = c.mat("clay", "belly");
    const body = c.part("torso", { position: [0, 0.72, 0] });
    c.add(c.ellipsoid(0.42, 0.45, 0.5, 28, 20), skin, { parent: body, rotation: [0.35, 0, 0] });
    c.add(c.ellipsoid(0.3, 0.34, 0.2, 22, 14), belly, { parent: body, position: [0, -0.05, 0.3], rotation: [0.35, 0, 0] });
    const tail = c.part("tail", { parent: body, position: [0, -0.2, -0.38] });
    c.add(c.taper([[0, 0, 0], [0, -0.1, -0.3], [0, -0.28, -0.6], [0.05, -0.42, -0.85]], (u) => 0.26 * (1 - u) + 0.03, 14), skin, { parent: tail });
    const head = c.part("head", { position: [0, 1.32, 0.3], explode: [0, 0.4, 0.3] });
    c.add(c.ellipsoid(0.32, 0.27, 0.38, 26, 18), skin, { parent: head });
    c.add(c.ellipsoid(0.27, 0.12, 0.3, 22, 12), skin, { parent: head, position: [0, -0.12, 0.12] });
    c.add(c.ellipsoid(0.22, 0.04, 0.24, 18, 8), c.mat("matte", "mouth"), { parent: head, position: [0, -0.15, 0.16] });
    const tooth = c.mat("plastic", "#fffdf5");
    for (let i = 0; i < 4; i++) c.add(c.cone(0.025, 0.06, 6), tooth, { parent: head, position: [(i - 1.5) * 0.09, -0.13, 0.36 - Math.abs(i - 1.5) * 0.03], rotation: [Math.PI, 0, 0] });
    c.eyes([0, 0.1, 0.28], 0.15, 0.06, head);
    const spike = c.mat("plastic", "spike");
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      c.add(c.cone(0.08 - u * 0.03, 0.16 - u * 0.05, 10), spike, { position: [0, 1.25 - u * 0.75, 0.05 - u * 0.85], rotation: [-0.5 - u * 0.4, 0, 0] });
    }
    for (const s of [-1, 1]) {
      c.add(c.capsule(0.05, 0.12, 10), skin, { parent: body, position: [s * 0.3, 0.12, 0.32], rotation: [1.1, 0, s * 0.3] });
      const leg = c.part(`leg-${s < 0 ? "l" : "r"}`, { position: [s * 0.24, 0.42, -0.05], explode: [s * 0.35, -0.1, 0] });
      c.add(c.capsule(0.15, 0.2, 14), skin, { parent: leg, position: [0, -0.12, 0] });
      c.add(c.ellipsoid(0.15, 0.08, 0.24, 16, 10), skin, { parent: leg, position: [0, -0.36, 0.08] });
      for (let k = -1; k <= 1; k++) c.add(c.cone(0.03, 0.06, 6), tooth, { parent: leg, position: [k * 0.07, -0.37, 0.3], rotation: [Math.PI / 2, 0, 0] });
    }
    c.clip(combine("roar", [swing("h", [{ node: head, axis: "x", angle: 0.16 }], 1.6), swing("t", [{ node: tail, axis: "y", angle: 0.25 }], 1.6)]));
    c.clip(breathe("breathe", body, 0.03, 2.8));
  },
};

export const dinoLongneck: ToyDefinition = {
  id: "dino-longneck",
  name: t("Longneck dinosaur", "ديناصور طويل الرقبة", "דינוזאור ארוך צוואר"),
  group: "animals",
  heightCm: 26,
  tags: ["dinosaur", "animal"],
  budget: [3000, 10000, 32000],
  variants: [
    { key: "moss", name: t("Moss", "طحلبي", "טחב"), colors: { skin: "#8cc152", spots: "#4f8a2b" } },
    { key: "lilac", name: t("Lilac", "ليلكي", "לילך"), colors: { skin: "#b39ddb", spots: "#7e57c2" } },
  ],
  build(c) {
    const skin = c.mat("clay", "skin");
    c.add(c.ellipsoid(0.62, 0.4, 0.38, 30, 20), skin, { position: [0, 0.62, 0] });
    const neck = c.part("neck", { position: [0.42, 0.82, 0] });
    c.add(c.taper([[0, 0, 0], [0.22, 0.45, 0], [0.32, 0.9, 0], [0.44, 1.12, 0]], (u) => 0.2 - u * 0.1, 14), skin, { parent: neck });
    c.add(c.ellipsoid(0.17, 0.12, 0.13, 18, 12), skin, { parent: neck, position: [0.52, 1.16, 0] });
    for (const s of [-1, 1]) c.add(c.sphere(0.035, 10, 8), c.mat("plastic", "#1d1b22"), { parent: neck, position: [0.56, 1.21, s * 0.1] });
    c.add(c.taper([[-0.5, 0.6, 0], [-0.9, 0.45, 0], [-1.2, 0.3, 0.1], [-1.4, 0.22, 0.25]], (u) => 0.22 * (1 - u) + 0.02, 12), skin, {});
    for (const [x, z] of [[0.36, 0.22], [0.36, -0.22], [-0.34, 0.22], [-0.34, -0.22]] as const) c.add(c.cylinder(0.11, 0.13, 0.42, 16), skin, { position: [x, 0.21, z] });
    const spots = c.mat("clay", "spots");
    for (let i = 0; i < 7; i++) {
      const a = c.random() * Math.PI * 2;
      c.add(c.sphere(0.07 + c.random() * 0.04, 12, 8), spots, { position: [Math.cos(a) * 0.4, 0.82 + c.random() * 0.1, Math.sin(a) * 0.26], scale: [1, 0.35, 1] });
    }
    c.clip(swing("graze", [{ node: neck, axis: "z", angle: 0.18 }], 3));
  },
};

export const dinoTriceratops: ToyDefinition = {
  id: "dino-tri",
  name: t("Three-horn dinosaur", "ديناصور بثلاثة قرون", "דינוזאור שלוש קרניים"),
  group: "animals",
  heightCm: 16,
  tags: ["dinosaur", "animal"],
  budget: [3000, 10000, 30000],
  variants: [
    { key: "sand", name: t("Sand", "رملي", "חול"), colors: { skin: "#e8a44a", frill: "#d0573b", horn: "#fff6e0" } },
    { key: "teal", name: t("Teal", "فيروزي", "טורקיז"), colors: { skin: "#3cb4a5", frill: "#f2c14e", horn: "#ffffff" } },
  ],
  build(c) {
    const skin = c.mat("clay", "skin");
    c.add(c.ellipsoid(0.6, 0.38, 0.42, 28, 20), skin, { position: [0, 0.55, 0] });
    c.add(c.taper([[-0.5, 0.55, 0], [-0.85, 0.42, 0], [-1.1, 0.3, 0]], (u) => 0.2 * (1 - u) + 0.03, 12), skin, {});
    const head = c.part("head", { position: [0.62, 0.62, 0], explode: [0.4, 0.1, 0] });
    c.add(c.ellipsoid(0.28, 0.24, 0.24, 22, 16), skin, { parent: head });
    c.add(c.cylinder(0.36, 0.36, 0.06, 24), c.mat("clay", "frill"), { parent: head, position: [-0.14, 0.14, 0], rotation: [0, 0, Math.PI / 2 + 0.5] });
    const horn = c.mat("plastic", "horn");
    c.add(c.cone(0.05, 0.22, 10), horn, { parent: head, position: [0.3, 0.02, 0], rotation: [0, 0, -1.4] });
    for (const s of [-1, 1]) {
      c.add(c.cone(0.05, 0.3, 10), horn, { parent: head, position: [0.08, 0.24, s * 0.12], rotation: [s * 0.2, 0, -0.7] });
      c.add(c.sphere(0.04, 10, 8), c.mat("plastic", "#1d1b22"), { parent: head, position: [0.16, 0.08, s * 0.17] });
    }
    for (const [x, z] of [[0.34, 0.24], [0.34, -0.24], [-0.32, 0.24], [-0.32, -0.24]] as const) c.add(c.cylinder(0.1, 0.12, 0.34, 14), skin, { position: [x, 0.17, z] });
    c.clip(swing("nod", [{ node: head, axis: "z", angle: 0.15 }], 1.8));
  },
};

export const CHARACTER_TOYS = [teddyBear, bunny, ragDoll, rubberDuck, pullElephant, dinoRex, dinoLongneck, dinoTriceratops];
void bob;
