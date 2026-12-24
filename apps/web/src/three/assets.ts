"use client";

import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

/**
 * AssetManager: one GLTFLoader for the whole site with the Meshopt, Draco and KTX2 (Basis)
 * decoders, served from this site (/three). Each file is downloaded and parsed once; scenes get
 * clones that share geometry and materials, so ten cars cost one car's memory.
 */
export interface ToyIndexEntry {
  id: string;
  name: Record<string, string>;
  group: string;
  heightCm: number;
  sizeCm: [number, number, number];
  triangles: [number, number, number];
  clips: string[];
  parts: { name: string; explode?: [number, number, number] }[];
  lod1: string;
  bytesLod1: number;
  variants: Record<string, { file: string; bytes: number; name: Record<string, string> }>;
}

class AssetManager {
  private loader: GLTFLoader | null = null;
  private ktx2: KTX2Loader | null = null;
  private files = new Map<string, Promise<GLTF>>();
  private index: Promise<Record<string, ToyIndexEntry>> | null = null;

  private get gltf(): GLTFLoader {
    if (!this.loader) {
      const draco = new DRACOLoader().setDecoderPath("/three/draco/");
      this.ktx2 = new KTX2Loader().setTranscoderPath("/three/basis/");
      this.loader = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(this.ktx2).setMeshoptDecoder(MeshoptDecoder);
    }
    return this.loader;
  }

  /** KTX2 textures need to know what the GPU can decode. Called once a canvas exists. */
  attach(renderer: THREE.WebGLRenderer) {
    void this.gltf;
    try {
      this.ktx2?.detectSupport(renderer);
    } catch {
      /* uploaded GLBs without KTX2 textures still load */
    }
  }

  /** The library's model index (sizes, clips, parts, files), from npm run models. */
  library(): Promise<Record<string, ToyIndexEntry>> {
    this.index ??= fetch("/models/index.json")
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, ToyIndexEntry>>) : {}))
      .catch(() => ({}));
    return this.index;
  }

  load(url: string): Promise<GLTF> {
    let p = this.files.get(url);
    if (!p) {
      p = this.gltf.loadAsync(url);
      p.catch(() => this.files.delete(url));
      this.files.set(url, p);
    }
    return p;
  }

  /** A copy of a file's scene for one place in a scene: shared geometry and materials, own transforms. */
  async instance(url: string): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }> {
    const gltf = await this.load(url);
    return { scene: gltf.scene.clone(true), animations: gltf.animations };
  }

  /** The file for a library toy at a level of detail; medium and low use the light file. */
  async toyUrl(toyId: string, variant: string | null, detail: "low" | "medium" | "high"): Promise<string | null> {
    const entry = (await this.library())[toyId];
    if (!entry) return null;
    const keys = Object.keys(entry.variants);
    const wanted = variant && entry.variants[variant] ? variant : keys[0];
    // The light file is drawn in the first colour; another colour needs its own (detailed) file.
    if (detail !== "high" && (!wanted || wanted === keys[0])) return entry.lod1;
    return (wanted && entry.variants[wanted]?.file) || entry.lod1;
  }

  /** Start downloading files the visitor will probably need next (when the browser is idle). */
  preload(urls: string[]) {
    const run = () => urls.forEach((u) => void this.load(u).catch(() => undefined));
    if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 4000 });
    else setTimeout(run, 1200);
  }

  /** Forget a file (an uploaded model replaced in the admin preview). */
  forget(url: string) {
    const p = this.files.get(url);
    this.files.delete(url);
    void p?.then((g) => disposeObject(g.scene)).catch(() => undefined);
  }
}

/** Frees the GPU memory of an object's geometry, materials and textures. */
export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
      m.dispose();
    }
  });
}

export const assets = new AssetManager();
