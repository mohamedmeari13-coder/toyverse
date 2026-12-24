import { toyCatalogue } from "@toyverse/toys3d";

/**
 * The built-in 3D toy library, as the API needs it: which toy ids exist and their colour variants.
 * Built once from the library's definitions (no geometry is made here).
 */
const LIBRARY = new Map(toyCatalogue().map((t) => [t.id, t.variants.map((v) => v.key)]));

export const isLibraryToy = (id: string) => LIBRARY.has(id);

/** The variant to show: the one asked for if the toy has it, else the toy's first colour. */
export function toyVariantOf(id: string, wanted: string | null | undefined): string | null {
  const variants = LIBRARY.get(id);
  if (!variants?.length) return wanted ?? null;
  return wanted && variants.includes(wanted) ? wanted : variants[0]!;
}

/** A library toy reference for the storefront: { id, variant }, or null when the product has none. */
export const toyRef = (id: string | null | undefined, variant: string | null | undefined) => (id ? { id, variant: toyVariantOf(id, variant) } : null);

export const libraryToyIds = () => [...LIBRARY.keys()];
