import { BuildContext, finalize, type BuildOptions, type BuiltToy, type ToyDefinition } from "./core";
import { CHARACTER_TOYS } from "./toys/characters";
import { LEARNING_TOYS } from "./toys/learning";
import { VEHICLE_TOYS } from "./toys/vehicles";
import { WORLD_TOYS } from "./toys/world";

export * from "./core";
export * as clips from "./clips";
export * as motion from "./motion";
export { glyphGeometry, GLYPH_CHARS } from "./glyphs";

/** Every toy in the library, in shelf order. */
export const TOYS: ToyDefinition[] = [...CHARACTER_TOYS, ...VEHICLE_TOYS, ...LEARNING_TOYS, ...WORLD_TOYS];

const BY_ID = new Map(TOYS.map((t) => [t.id, t]));

export function toyDefinition(id: string): ToyDefinition | undefined {
  return BY_ID.get(id);
}

export function isToyId(id: unknown): id is string {
  return typeof id === "string" && BY_ID.has(id);
}

/** Builds a toy from a definition at the given detail level, ready to add to a scene. */
export function buildToy(def: ToyDefinition, opts: BuildOptions = {}): BuiltToy {
  const ctx = new BuildContext(def, opts);
  def.build(ctx);
  return finalize(ctx, opts.keepPieces);
}

export function buildToyById(id: string, opts: BuildOptions = {}): BuiltToy {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown toy "${id}"`);
  return buildToy(def, opts);
}

/** A light description of every toy for menus and the admin (no geometry). */
export function toyCatalogue() {
  return TOYS.map((t) => ({
    id: t.id,
    name: t.name,
    group: t.group,
    heightCm: t.heightCm,
    tags: t.tags,
    variants: t.variants.map((v) => ({ key: v.key, name: v.name, swatch: Object.values(v.colors)[0] ?? "#cccccc" })),
  }));
}

export type ToyCatalogueEntry = ReturnType<typeof toyCatalogue>[number];
