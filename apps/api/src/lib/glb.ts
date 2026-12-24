import { badRequest } from "./errors";

/**
 * Reads an uploaded GLB (binary glTF 2.0) without running any of it: the header, the JSON chunk,
 * and the numbers the shop needs to know before the model goes live (triangles, size, clips,
 * named parts, textures). Files the storefront viewer cannot open are refused with a reason.
 */
export const SUPPORTED_EXTENSIONS = new Set([
  "KHR_draco_mesh_compression",
  "EXT_meshopt_compression",
  "KHR_mesh_quantization",
  "KHR_texture_basisu",
  "KHR_texture_transform",
  "KHR_materials_clearcoat",
  "KHR_materials_sheen",
  "KHR_materials_transmission",
  "KHR_materials_ior",
  "KHR_materials_specular",
  "KHR_materials_emissive_strength",
  "KHR_materials_volume",
  "KHR_materials_unlit",
  "KHR_lights_punctual",
  "EXT_texture_webp",
]);

export const MODEL_LIMITS = { bytes: 25 * 1024 * 1024, triangles: 400_000, textures: 16 };

export interface GlbInfo {
  triangles: number;
  meshes: number;
  materials: number;
  textures: number;
  animations: string[];
  /** Named nodes (candidates for hotspots and the exploded view). */
  parts: string[];
  /** Size in metres from the position bounds (glTF units are metres). */
  sizeM: [number, number, number] | null;
  extensionsUsed: string[];
  warnings: string[];
}

interface Gltf {
  asset?: { version?: string };
  accessors?: { count: number; min?: number[]; max?: number[] }[];
  meshes?: { primitives: { attributes: Record<string, number>; indices?: number; mode?: number }[] }[];
  nodes?: { name?: string; mesh?: number; matrix?: number[]; scale?: number[] }[];
  materials?: unknown[];
  textures?: unknown[];
  images?: { uri?: string; mimeType?: string }[];
  animations?: { name?: string }[];
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  buffers?: { uri?: string; byteLength: number }[];
}

export function inspectGlb(data: Buffer): GlbInfo {
  if (data.length < 20 || data.toString("latin1", 0, 4) !== "glTF") throw badRequest("not_glb", "This is not a GLB file (binary glTF)");
  if (data.length > MODEL_LIMITS.bytes) throw badRequest("too_large", `3D models can be up to ${MODEL_LIMITS.bytes / 1024 / 1024} MB`);
  const version = data.readUInt32LE(4);
  const length = data.readUInt32LE(8);
  if (version !== 2) throw badRequest("glb_version", "Only glTF 2.0 models are supported");
  if (length !== data.length) throw badRequest("glb_truncated", "The file is incomplete");
  const jsonLength = data.readUInt32LE(12);
  if (data.toString("latin1", 16, 20) !== "JSON" || 20 + jsonLength > data.length) throw badRequest("glb_broken", "The file's description chunk is missing");
  let gltf: Gltf;
  try {
    gltf = JSON.parse(data.toString("utf8", 20, 20 + jsonLength)) as Gltf;
  } catch {
    throw badRequest("glb_broken", "The file's description cannot be read");
  }
  if (!gltf.asset?.version?.startsWith("2")) throw badRequest("glb_version", "Only glTF 2.0 models are supported");
  const required = gltf.extensionsRequired ?? [];
  const unsupported = required.filter((e) => !SUPPORTED_EXTENSIONS.has(e));
  if (unsupported.length) throw badRequest("glb_extension", `The viewer cannot open models that need: ${unsupported.join(", ")}`, { unsupported });
  // External files would be fetched from wherever they point: everything must be inside the GLB.
  if ((gltf.buffers ?? []).some((b) => b.uri) || (gltf.images ?? []).some((i) => i.uri && !i.uri.startsWith("data:"))) {
    throw badRequest("glb_external", "The model refers to outside files. Export it as a single self-contained GLB.");
  }

  const accessors = gltf.accessors ?? [];
  let triangles = 0;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const mode = prim.mode ?? 4;
      const count = prim.indices !== undefined ? (accessors[prim.indices]?.count ?? 0) : (accessors[prim.attributes.POSITION ?? -1]?.count ?? 0);
      if (mode === 4) triangles += Math.floor(count / 3);
      else if (mode === 5 || mode === 6) triangles += Math.max(0, count - 2);
      const pos = accessors[prim.attributes.POSITION ?? -1];
      if (pos?.min && pos.max) for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i]!, pos.min[i]!);
        hi[i] = Math.max(hi[i]!, pos.max[i]!);
      }
    }
  }
  const warnings: string[] = [];
  if (triangles > MODEL_LIMITS.triangles) throw badRequest("too_detailed", `The model has ${triangles.toLocaleString("en")} triangles; up to ${MODEL_LIMITS.triangles.toLocaleString("en")} are allowed. Reduce it (decimate) and export again.`);
  if (triangles > 150_000) warnings.push("heavy: over 150,000 triangles will be slow on phones");
  const textures = gltf.textures?.length ?? 0;
  if (textures > MODEL_LIMITS.textures) warnings.push(`many textures (${textures})`);
  const used = gltf.extensionsUsed ?? [];
  if (!used.includes("EXT_meshopt_compression") && !used.includes("KHR_draco_mesh_compression") && data.length > 2 * 1024 * 1024) warnings.push("not compressed: Draco or Meshopt would make it load faster");
  const sizeM = Number.isFinite(lo[0]) ? ([hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!].map((v) => Math.round(v * 1000) / 1000) as [number, number, number]) : null;
  if (sizeM && Math.max(...sizeM) > 5) warnings.push("larger than 5 m: the model may not be in metres");
  if (sizeM && Math.max(...sizeM) < 0.01) warnings.push("smaller than 1 cm: the model may not be in metres");
  if (!(gltf.meshes ?? []).some((m) => m.primitives.some((p) => p.attributes.NORMAL !== undefined))) warnings.push("no normals: shading may look flat");
  return {
    triangles,
    meshes: gltf.meshes?.length ?? 0,
    materials: gltf.materials?.length ?? 0,
    textures,
    animations: (gltf.animations ?? []).map((a, i) => a.name || `clip ${i + 1}`),
    parts: (gltf.nodes ?? []).map((n) => n.name).filter((n): n is string => Boolean(n)).slice(0, 200),
    sizeM,
    extensionsUsed: used,
    warnings,
  };
}
