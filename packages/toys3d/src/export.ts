import type * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

/**
 * Turns a built toy into a binary glTF (GLB). Works in browsers and in Node; in Node, three.js's
 * exporter needs FileReader, which is provided here on top of Node's own Blob.
 */
function ensureFileReader() {
  const g = globalThis as unknown as { FileReader?: unknown };
  if (g.FileReader) return;
  g.FileReader = class {
    result: ArrayBuffer | string | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) {
      void blob.arrayBuffer().then((b) => {
        this.result = b;
        this.onloadend?.();
      });
    }
    readAsDataURL(blob: Blob) {
      void blob.arrayBuffer().then((b) => {
        this.result = `data:${blob.type || "application/octet-stream"};base64,${Buffer.from(b).toString("base64")}`;
        this.onloadend?.();
      });
    }
  };
}

export async function toGlb(root: THREE.Object3D, clips: THREE.AnimationClip[]): Promise<Uint8Array> {
  ensureFileReader();
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(root, { binary: true, animations: clips, onlyVisible: true, includeCustomExtensions: false });
  return new Uint8Array(result as ArrayBuffer);
}
