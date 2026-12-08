// Rig baker smooth renderer: pure helpers (premultiplied part cache, live grid cells, value noise, deformers); split from bake-rig-smooth.ts.
import type { Image } from './png-lite';
import { Q, sinQ16 } from './bake-rig-math';
import type { Samp } from './bake-rig-sub';
import type { Deform, Noise } from './bake-rig-types';

/** Premultiplied integer RGBA of a part image: rgb = c * a, alpha = a * 255 (all 0..65025). */
export const PM_FULL = 65025;
const premul = new WeakMap<Image, Int32Array>();
export function premultiplied(img: Image): Int32Array {
  let pm = premul.get(img);
  if (pm !== undefined) return pm;
  pm = new Int32Array(img.width * img.height * 4);
  for (let i = 0; i < pm.length; i += 4) {
    const a = img.data[i + 3] ?? 0;
    for (let k = 0; k < 3; k++) pm[i + k] = (img.data[i + k] ?? 0) * a;
    pm[i + 3] = a * 255;
  }
  premul.set(img, pm);
  return pm;
}

/** 1 for each grid cell whose source (plus a 1 px margin) has any alpha; cached per image and step. */
const cellCache = new WeakMap<Image, Map<number, Uint8Array>>();
export function liveCells(img: Image, step: number, nx: number, ny: number): Uint8Array {
  const byStep = cellCache.get(img) ?? new Map<number, Uint8Array>();
  cellCache.set(img, byStep);
  const key = step * 4096 + nx * 64 + ny;
  const memo = byStep.get(key);
  if (memo !== undefined) return memo;
  const live = new Uint8Array(nx * ny);
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const x0 = Math.max(0, i * step - 1);
      const y0 = Math.max(0, j * step - 1);
      const x1 = Math.min(img.width, (i + 1) * step + 1);
      const y1 = Math.min(img.height, (j + 1) * step + 1);
      let any = 0;
      for (let y = y0; y < y1 && any === 0; y++)
        for (let x = x0; x < x1; x++) if ((img.data[(y * img.width + x) * 4 + 3] ?? 0) > 0) any = 1;
      live[j * nx + i] = any;
    }
  byStep.set(key, live);
  return live;
}

/** Integer hash to [-Q, Q). */
export function hashQ(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) % (2 * Q)) - Q;
}
/** Bilinear integer value noise at image px (x, y), in Q16 (-Q..Q). */
export function noiseQ(x: number, y: number, z: number, n: Noise): number {
  const c = n.cellPx;
  const gx = Math.floor(x / c);
  const gy = Math.floor(y / c);
  const rx = x - gx * c;
  const ry = y - gy * c;
  const h = (i: number, j: number): number => hashQ(gx + i, gy + j, z, n.seed);
  return Math.floor(
    (h(0, 0) * (c - rx) * (c - ry) +
      h(1, 0) * rx * (c - ry) +
      h(0, 1) * (c - rx) * ry +
      h(1, 1) * rx * ry) /
      (c * c),
  );
}
/** The deformer offset (Q16 image px) at vertex (x, y) of output frame s.f. */
export function deformAt(d: Deform | undefined, x: number, y: number, s: Samp): [number, number] {
  let ox = 0;
  let oy = 0;
  const w = d?.wave;
  if (w !== undefined) {
    const along = w.axis === 'x' ? y : x;
    const off =
      w.ampPx *
      sinQ16(
        Math.floor((360 * along) / w.wavelengthPx) +
          (w.phase ?? 0) +
          Math.floor((w.phasePerFrame * s.f) / s.k),
      );
    if (w.axis === 'x') ox += off;
    else oy += off;
  }
  const n = d?.noise;
  if (n !== undefined) {
    const at = (key: number, z: number): number =>
      Math.floor((n.ampPx * noiseQ(x, y, key * 2 + z, n)) / 1);
    // Linear between the key samples (r = 0 is key j exactly).
    const mix = (z: number): number =>
      s.r === 0 ? at(s.j, z) : Math.floor(((s.k - s.r) * at(s.j, z) + s.r * at(s.j1, z)) / s.k);
    ox += mix(0);
    oy += mix(1);
  }
  return [ox, oy];
}
