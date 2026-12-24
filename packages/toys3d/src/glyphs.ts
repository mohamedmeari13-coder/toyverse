import type * as THREE from "three";
import { mergeAll, type BuildContext } from "./core";

/**
 * A small rounded "toy" stroke font, drawn for this library: Latin capitals, digits, and the first
 * letters of the Arabic and Hebrew alphabets. Each glyph is a few strokes on a 1-unit-tall grid;
 * strokes become soft rods with round joints, like letters pressed out of clay or moulded on a
 * wooden block.
 */
type P = [number, number];
interface Stroke {
  pts: P[];
  /** Smooth curve through the points (arcs); otherwise straight segments with round joints. */
  smooth?: boolean;
}

function arc(cx: number, cy: number, rx: number, ry: number, fromDeg: number, toDeg: number, n = 14): Stroke {
  const pts: P[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / n) * Math.PI) / 180;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return { pts, smooth: true };
}
const line = (...pts: P[]): Stroke => ({ pts });
const dot = (x: number, y: number): Stroke => ({ pts: [[x, y]] });

const GLYPHS: Record<string, Stroke[]> = {
  A: [line([0, 0], [0.4, 1], [0.8, 0]), line([0.17, 0.38], [0.63, 0.38])],
  B: [line([0, 0], [0, 1], [0.42, 1]), arc(0.42, 0.75, 0.24, 0.25, 90, -90), line([0.42, 0.5], [0, 0.5], [0.48, 0.5]), arc(0.48, 0.25, 0.26, 0.25, 90, -90), line([0.48, 0], [0, 0])],
  C: [arc(0.45, 0.5, 0.42, 0.5, 48, 312, 18)],
  D: [line([0, 0], [0, 1], [0.32, 1]), arc(0.32, 0.5, 0.42, 0.5, 90, -90, 16), line([0.32, 0], [0, 0])],
  E: [line([0.68, 1], [0, 1], [0, 0], [0.68, 0]), line([0, 0.5], [0.52, 0.5])],
  F: [line([0.68, 1], [0, 1], [0, 0]), line([0, 0.5], [0.52, 0.5])],
  G: [arc(0.45, 0.5, 0.42, 0.5, 48, 345, 18), line([0.86, 0.42], [0.86, 0.12]), line([0.5, 0.42], [0.86, 0.42])],
  H: [line([0, 0], [0, 1]), line([0.7, 0], [0.7, 1]), line([0, 0.5], [0.7, 0.5])],
  I: [line([0, 1], [0.4, 1]), line([0.2, 1], [0.2, 0]), line([0, 0], [0.4, 0])],
  J: [line([0.62, 1], [0.62, 0.32]), arc(0.34, 0.32, 0.28, 0.32, 0, -180, 12)],
  K: [line([0, 0], [0, 1]), line([0.68, 1], [0, 0.42]), line([0.22, 0.6], [0.72, 0])],
  L: [line([0, 1], [0, 0], [0.6, 0])],
  M: [line([0, 0], [0, 1], [0.42, 0.42], [0.84, 1], [0.84, 0])],
  N: [line([0, 0], [0, 1], [0.7, 0], [0.7, 1])],
  O: [arc(0.45, 0.5, 0.45, 0.5, 0, 360, 22)],
  P: [line([0, 0], [0, 1], [0.38, 1]), arc(0.38, 0.75, 0.28, 0.25, 90, -90), line([0.38, 0.5], [0, 0.5])],
  Q: [arc(0.45, 0.5, 0.45, 0.5, 0, 360, 22), line([0.55, 0.26], [0.9, -0.06])],
  R: [line([0, 0], [0, 1], [0.38, 1]), arc(0.38, 0.75, 0.28, 0.25, 90, -90), line([0.38, 0.5], [0, 0.5]), line([0.32, 0.5], [0.7, 0])],
  S: [{ pts: [...arc(0.38, 0.75, 0.32, 0.25, 15, 270, 12).pts, ...arc(0.38, 0.25, 0.34, 0.25, 90, -165, 12).pts.slice(1)], smooth: true }],
  T: [line([0, 1], [0.8, 1]), line([0.4, 1], [0.4, 0])],
  U: [line([0, 1], [0, 0.36]), arc(0.36, 0.36, 0.36, 0.36, 180, 360, 12), line([0.72, 0.36], [0.72, 1])],
  V: [line([0, 1], [0.4, 0], [0.8, 1])],
  W: [line([0, 1], [0.24, 0], [0.5, 0.62], [0.76, 0], [1, 1])],
  X: [line([0, 1], [0.7, 0]), line([0.7, 1], [0, 0])],
  Y: [line([0, 1], [0.4, 0.5], [0.8, 1]), line([0.4, 0.5], [0.4, 0])],
  Z: [line([0, 1], [0.7, 1], [0, 0], [0.7, 0])],
  "0": [arc(0.36, 0.5, 0.36, 0.5, 0, 360, 22)],
  "1": [line([0.08, 0.78], [0.36, 1], [0.36, 0]), line([0.1, 0], [0.62, 0])],
  "2": [arc(0.36, 0.68, 0.33, 0.32, 160, -35, 12), line([0.63, 0.5], [0, 0], [0.72, 0])],
  "3": [arc(0.36, 0.75, 0.3, 0.25, 155, -90, 12), arc(0.36, 0.25, 0.34, 0.25, 90, -160, 12)],
  "4": [line([0.56, 0], [0.56, 1], [0, 0.3], [0.76, 0.3])],
  "5": [line([0.66, 1], [0.12, 1], [0.06, 0.56]), arc(0.36, 0.32, 0.34, 0.32, 135, -150, 14)],
  "6": [arc(0.38, 0.3, 0.32, 0.3, 0, 360, 18), { pts: [[0.06, 0.36], [0.14, 0.74], [0.5, 1]], smooth: true }],
  "7": [line([0, 1], [0.7, 1], [0.24, 0])],
  "8": [arc(0.36, 0.76, 0.27, 0.24, 0, 360, 16), arc(0.36, 0.26, 0.33, 0.26, 0, 360, 18)],
  "9": [arc(0.36, 0.7, 0.3, 0.3, 0, 360, 18), { pts: [[0.66, 0.66], [0.58, 0.24], [0.24, 0]], smooth: true }],
  // Arabic (isolated forms)
  "ا": [line([0.2, 0], [0.2, 1])],
  "ب": [{ pts: [[0.92, 0.5], [0.86, 0.2], [0.5, 0.1], [0.14, 0.2], [0.08, 0.5]], smooth: true }, dot(0.5, -0.18)],
  "ت": [{ pts: [[0.92, 0.5], [0.86, 0.2], [0.5, 0.1], [0.14, 0.2], [0.08, 0.5]], smooth: true }, dot(0.38, 0.5), dot(0.62, 0.5)],
  "ث": [{ pts: [[0.92, 0.5], [0.86, 0.2], [0.5, 0.1], [0.14, 0.2], [0.08, 0.5]], smooth: true }, dot(0.38, 0.5), dot(0.62, 0.5), dot(0.5, 0.72)],
  "ج": [{ pts: [[0.12, 0.78], [0.5, 0.84], [0.78, 0.72], [0.26, 0.42], [0.12, 0.12], [0.5, -0.14], [0.86, 0.02]], smooth: true }, dot(0.52, 0.36)],
  // Hebrew
  "א": [line([0.08, 1], [0.72, 0]), { pts: [[0.64, 1], [0.6, 0.66], [0.44, 0.56]], smooth: true }, { pts: [[0.14, 0.04], [0.2, 0.4], [0.34, 0.46]], smooth: true }],
  "ב": [line([0.04, 1], [0.56, 1]), { pts: [[0.56, 1], [0.66, 0.9], [0.66, 0.1]], smooth: true }, line([0, 0.08], [0.82, 0.08])],
  "ג": [line([0.12, 1], [0.42, 1]), { pts: [[0.42, 1], [0.5, 0.86], [0.5, 0]], smooth: true }, line([0.08, 0], [0.42, 0.36])],
  "ד": [line([0, 1], [0.82, 1]), line([0.62, 1], [0.62, 0])],
  "ה": [line([0, 1], [0.7, 1], [0.7, 0]), line([0.08, 0], [0.08, 0.6])],
};

export const GLYPH_CHARS = Object.keys(GLYPHS);

function glyphWidth(strokes: Stroke[]) {
  let min = Infinity, max = -Infinity;
  for (const s of strokes) for (const [x] of s.pts) {
    min = Math.min(min, x);
    max = Math.max(max, x);
  }
  return { min, max };
}

/**
 * One glyph as a raised rounded rod shape on the XY plane, centred, `height` tall, standing out
 * towards +z by `radius`.
 */
export function glyphGeometry(ctx: BuildContext, char: string, height: number, radius: number): THREE.BufferGeometry {
  const strokes = GLYPHS[char] ?? GLYPHS[char.toUpperCase()];
  if (!strokes) throw new Error(`no glyph for "${char}"`);
  const { min, max } = glyphWidth(strokes);
  const cx = (min + max) / 2;
  const k = height;
  const at = ([x, y]: P): [number, number, number] => [(x - cx) * k, (y - 0.5) * k, 0];
  const geos: THREE.BufferGeometry[] = [];
  for (const s of strokes) {
    if (s.pts.length === 1) {
      const g = ctx.sphere(radius * 1.35, 12, 8);
      g.translate(...at(s.pts[0]!));
      geos.push(g);
    } else if (s.smooth) {
      geos.push(ctx.tube(s.pts.map(at), radius, false, 8));
    } else {
      for (let i = 0; i < s.pts.length - 1; i++) geos.push(ctx.tube([at(s.pts[i]!), at(s.pts[i + 1]!)], radius, false, 8));
    }
  }
  const g = mergeAll(geos);
  g.scale(1, 1, 0.55);
  return g;
}
