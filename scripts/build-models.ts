// npm run models: exports the 3D toy library as optimised GLB files for the store.
//   apps/web/public/models/<toy>--<variant>.glb   high detail, every colour variant
//   apps/web/public/models/<toy>.lod1.glb         medium detail (shown first, then replaced)
//   apps/web/public/models/index.json             sizes, triangle counts, clips, parts, files
//   docs/assets.md                                the asset table, from the same numbers
// Each file is welded, de-duplicated, quantised and compressed with Meshopt (EXT_meshopt_compression),
// which the store's loader decodes. The files are generated, not stored in git.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Logger, WebIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMaterialsClearcoat, KHRMaterialsSheen, KHRMeshQuantization, KHRMaterialsEmissiveStrength } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, quantize } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { buildToy, materialCache, TOYS } from "../packages/toys3d/src/index";
import { toGlb } from "../packages/toys3d/src/export";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(root, "apps/web/public/models");
const only = process.argv.slice(2);

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new WebIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, KHRMaterialsClearcoat, KHRMaterialsSheen, KHRMaterialsEmissiveStrength])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

async function optimise(glb: Uint8Array): Promise<Uint8Array> {
  const doc = await io.readBinary(glb);
  doc.setLogger(new Logger(Logger.Verbosity.WARN));
  await doc.transform(dedup(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  return io.writeBinary(doc);
}

if (!only.length) rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

interface Entry {
  id: string;
  name: (typeof TOYS)[number]["name"];
  group: string;
  heightCm: number;
  sizeCm: [number, number, number];
  triangles: [number, number, number];
  clips: string[];
  parts: { name: string; explode?: [number, number, number] }[];
  lod1: string;
  variants: Record<string, { file: string; bytes: number; name: (typeof TOYS)[number]["name"] }>;
  bytesLod1: number;
}
const index: Record<string, Entry> = {};
let totalBytes = 0;
const started = Date.now();

for (const def of TOYS) {
  if (only.length && !only.includes(def.id)) continue;
  const materials = materialCache();
  const tris: number[] = [];
  for (const d of [0, 1, 2] as const) tris.push(Math.round(buildToy(def, { detail: d }).triangles));
  const lod = buildToy(def, { detail: 1, materials });
  const lodBytes = await optimise(await toGlb(lod.root, lod.clips));
  writeFileSync(join(outDir, `${def.id}.lod1.glb`), lodBytes);
  totalBytes += lodBytes.length;
  const variants: Entry["variants"] = {};
  let first: ReturnType<typeof buildToy> | null = null;
  for (const v of def.variants) {
    const toy = buildToy(def, { detail: 2, variant: v.key, materials: materialCache() });
    first ??= toy;
    const bytes = await optimise(await toGlb(toy.root, toy.clips));
    const file = `${def.id}--${v.key}.glb`;
    writeFileSync(join(outDir, file), bytes);
    variants[v.key] = { file: `/models/${file}`, bytes: bytes.length, name: v.name };
    totalBytes += bytes.length;
  }
  const s = first!.size;
  index[def.id] = {
    id: def.id,
    name: def.name,
    group: def.group,
    heightCm: def.heightCm,
    sizeCm: [Math.round(s.x * 1000) / 10, Math.round(s.y * 1000) / 10, Math.round(s.z * 1000) / 10],
    triangles: tris as [number, number, number],
    clips: first!.clips.map((c) => c.name),
    parts: first!.parts.map((p) => ({ name: p.name, ...(p.explode ? { explode: p.explode } : {}) })),
    lod1: `/models/${def.id}.lod1.glb`,
    bytesLod1: lodBytes.length,
    variants,
  };
  console.log(`${def.id.padEnd(18)} ${Object.keys(variants).length} variant(s)  ${(Object.values(variants)[0]!.bytes / 1024).toFixed(0)} KB high, ${(lodBytes.length / 1024).toFixed(0)} KB medium`);
}

if (!only.length) {
  writeFileSync(join(outDir, "index.json"), JSON.stringify(index));
  const rows = Object.values(index).map(
    (e) =>
      `| \`${e.id}\` | ${e.name.en} | ${e.group} | ${e.sizeCm.join(" × ")} | ${e.triangles.join(" / ")} | ${Object.keys(e.variants).length} | ${e.clips.join(", ") || "—"} | ${e.parts.filter((p) => p.explode).length || "—"} | ${(Object.values(e.variants)[0]!.bytes / 1024).toFixed(0)} KB |`,
  );
  const md = `# TOYVERSE 3D toy library

${Object.keys(index).length} original toys, all modelled in code in \`packages/toys3d\` (no third-party models, no scanned or copied
products). They are illustrations of toy types, not replicas of any real product, and the store labels them that way.

* **Geometry**: lathed, extruded, tubed and rounded-box shapes with generated UVs and normals, welded and indexed.
  Static pieces are merged per material, so a toy is a handful of draw calls.
* **Materials**: physically based (glossy and soft-touch plastic with clear coat, car paint, wood with
  vertex-colour grain, plush with sheen, rubber, metal, clay, glass, glowing lights).
* **Scale**: every toy is scaled to its real height in metres; the origin is at the bottom centre.
* **Detail levels**: low (crowds and instancing), medium (scenes, first view), high (product pages).
* **Animation clips**: wheel spin, rotors, waving, breathing, doors and lids, made from sampled maths.
* **Exploded view**: movable parts carry a direction for the exploded view.
* **Files**: \`npm run models\` writes Meshopt-compressed, quantised GLB files (${(totalBytes / 1024 / 1024).toFixed(1)} MB for all
  variants and medium-detail files) in ${((Date.now() - started) / 1000).toFixed(0)} s.

| Id | Name | Shelf | Size (cm, W × H × D) | Triangles (low / medium / high) | Variants | Clips | Exploded parts | High GLB |
|---|---|---|---|---|---|---|---|---|
${rows.join("\n")}
`;
  writeFileSync(join(root, "docs/assets.md"), md);
  console.log(`\n${Object.keys(index).length} toys, ${(totalBytes / 1024 / 1024).toFixed(1)} MB in total`);
}
