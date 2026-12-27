import type { Element } from '@core/index';

/**
 * Paints the pictures of a super's damage area from art the fight already has: the grain and streaks of the element's arena
 * floor, ramped to a muted palette, with soft torn edges and a few stamps of the element's debris. Pure pixels in, pixels out
 * (view only); `super-area-art.ts` bakes the result into textures. Alpha never reaches past the picture, so it stays in the box.
 */

export interface Pixels {
  readonly data: Uint8ClampedArray;
  readonly w: number;
  readonly h: number;
}

/** A source's brightness, stretched to 0..1 between its darkest and lightest parts. */
export interface Grain {
  readonly v: Float32Array;
  readonly w: number;
  readonly h: number;
}

/** A beam's strip is `STRIP_LONG` px along (it repeats) by `STRIP_WIDE` across; a tide's wall is the same, turned. */
export const STRIP_LONG = 512;
export const STRIP_WIDE = 160;
export const QUAKE_PX = 384;
export const VORTEX_PX = 256;
export const VORTEX_FRAMES = 6;

type Rgb = readonly [number, number, number];
/** Deep, middle and lit colour of each element: dusty, so it sits beside the painted floors. */
const RAMPS: Readonly<Record<Element, readonly [Rgb, Rgb, Rgb]>> = {
  fire: [[46, 12, 6], [158, 62, 22], [244, 188, 108]],
  water: [[8, 28, 44], [44, 100, 118], [188, 214, 208]],
  earth: [[30, 21, 13], [112, 85, 55], [204, 178, 138]],
  air: [[40, 50, 62], [122, 138, 148], [224, 230, 226]],
  void: [[22, 10, 34], [78, 46, 104], [184, 150, 210]],
};

export function grainOf(src: Pixels): Grain {
  const n = src.w * src.h;
  const v = new Float32Array(n);
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const l = Math.round(0.3 * (src.data[i * 4] ?? 0) + 0.59 * (src.data[i * 4 + 1] ?? 0) + 0.11 * (src.data[i * 4 + 2] ?? 0));
    v[i] = l;
    hist[l] = (hist[l] ?? 0) + 1;
  }
  let lo = 0;
  let hi = 255;
  for (let seen = hist[0] ?? 0; lo < 255 && seen < n * 0.02; seen += hist[++lo] ?? 0);
  for (let seen = hist[255] ?? 0; hi > lo && seen < n * 0.02; seen += hist[--hi] ?? 0);
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < n; i++) v[i] = clamp(((v[i] ?? 0) - lo) / span);
  return { v, w: src.w, h: src.h };
}

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const mod = (x: number, m: number): number => ((x % m) + m) % m;
/** 0 at `from`, 1 at `to`, eased; `from` may be the larger. */
const ease = (from: number, to: number, x: number): number => {
  const k = clamp((x - from) / (to - from));
  return k * k * (3 - 2 * k);
};

function at(g: Grain, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const xa = mod(x0, g.w);
  const xb = mod(x0 + 1, g.w);
  const ya = mod(y0, g.h) * g.w;
  const yb = mod(y0 + 1, g.h) * g.w;
  const top = (g.v[ya + xa] ?? 0) * (1 - fx) + (g.v[ya + xb] ?? 0) * fx;
  const low = (g.v[yb + xa] ?? 0) * (1 - fx) + (g.v[yb + xb] ?? 0) * fx;
  return top * (1 - fy) + low * fy;
}

/** The grain along `x` in a loop of `period` px: two reads crossfaded, so the ends meet. */
function looped(g: Grain, x: number, period: number, y: number): number {
  const p = mod(x, period);
  const k = p / period;
  return at(g, p, y) * (1 - k) + at(g, p - period, y) * k;
}

const hash = (i: number, j: number): number => (Math.imul(Math.imul(i + 7, 0x27d4eb2d) ^ Math.imul(j + 131, 0x165667b1), 0x2545f491) >>> 16) / 65535;

/** Value noise 0..1 that repeats every `period` cells along x. */
function noise(x: number, y: number, period: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = ease(0, 1, x - x0);
  const fy = ease(0, 1, y - y0);
  const xa = mod(x0, period);
  const xb = mod(x0 + 1, period);
  const top = hash(xa, y0) * (1 - fx) + hash(xb, y0) * fx;
  const low = hash(xa, y0 + 1) * (1 - fx) + hash(xb, y0 + 1) * fx;
  return top * (1 - fy) + low * fy;
}

const blank = (w: number, h: number): Pixels => ({ data: new Uint8ClampedArray(w * h * 4), w, h });

/** Writes the ramp colour at `t` (0 deep, 0.5 middle, 1 lit), darkened by `shade`, at `alpha`. */
function put(out: Pixels, i: number, element: Element, t: number, alpha: number, shade = 1): void {
  const ramp = RAMPS[element];
  const k = clamp(t) * 2;
  const lo = k < 1 ? ramp[0] : ramp[1];
  const hi = k < 1 ? ramp[1] : ramp[2];
  const f = k < 1 ? k : k - 1;
  out.data[i] = (lo[0] + (hi[0] - lo[0]) * f) * shade;
  out.data[i + 1] = (lo[1] + (hi[1] - lo[1]) * f) * shade;
  out.data[i + 2] = (lo[2] + (hi[2] - lo[2]) * f) * shade;
  out.data[i + 3] = clamp(alpha) * 255;
}

/** A picture being painted: `rows` fills its rows from `from` up to `to`, so a long paint can be cut into slices. */
export interface Painter {
  readonly out: Pixels;
  readonly rows: (from: number, to: number) => void;
}

/**
 * The beam along +x, looping in x: a stream of streaked matter with a lit core. `wisps` is the thinner bright layer that
 * runs faster over it.
 */
export function beamPainter(grain: Grain, element: Element, wisps: boolean): Painter {
  const out = blank(STRIP_LONG, STRIP_WIDE);
  const seed = wisps ? 40 : 0;
  const thin = element === 'air';
  const rows = (from: number, to: number): void => {
    for (let y = from; y < to; y++) {
      const s = (y + 0.5) / STRIP_WIDE;
      for (let x = 0; x < STRIP_LONG; x++) {
        const s2 = s + (noise(x / 64, s * 3 + seed, 8) - 0.5) * 0.22;
        const d = Math.abs(s2 - 0.5) * 2;
        const long = looped(grain, x * 0.28 + seed * 9, STRIP_LONG * 0.28, s2 * STRIP_WIDE * 2.6 + seed);
        const fine = looped(grain, x * 0.6, STRIP_LONG * 0.6, s2 * STRIP_WIDE * 5 + 190 + seed);
        const flow = noise(x / 128, s2 * 11 + seed, 4);
        const n = clamp((long * 0.45 + fine * 0.2 + flow * 0.35 - 0.22) * 1.9);
        // The torn edge: how far the stream reaches on this side of the axis, never past the box.
        const side = s < 0.5 ? 1 : 9;
        const reach = 0.99 - 0.3 * noise(x / 64, side + seed, 8) - 0.16 * noise(x / 16, side + 3 + seed, 32) * (1 - n);
        const edge = ease(reach, reach - 0.22, Math.max(d, Math.abs(s - 0.5) * 2));
        const core = Math.exp(-((d / 0.34) ** 2)) * (0.55 + 0.7 * noise(x / 64, 5 + seed, 8));
        const i = (y * STRIP_LONG + x) * 4;
        if (wisps) {
          put(out, i, element, 0.45 + 0.55 * n, edge * ease(0.5, 0.95, n) * (thin ? 0.45 : 0.6));
          continue;
        }
        const t = 0.08 + 0.62 * n + 0.38 * core;
        const alpha = edge * (0.6 + 0.34 * n + 0.3 * core) * (thin ? 0.8 : 1);
        put(out, i, element, t, alpha, 1 - 0.45 * ease(reach - 0.4, reach, d));
      }
    }
  };
  return { out, rows };
}

/**
 * The tide's wall going +x: `STRIP_WIDE` px across the way it travels (the foam crest at the right, a ragged wake at the
 * left) by `STRIP_LONG` along the wall, looping in y.
 */
export function tidePainter(grain: Grain, element: Element): Painter {
  const out = blank(STRIP_WIDE, STRIP_LONG);
  const rows = (from: number, to: number): void => {
    for (let y = from; y < to; y++) {
      // Billows bulging forward, no two the same width or depth, ragged along their fronts.
      const phase = (y / STRIP_LONG) * Math.PI * 4 + 6 * noise(y / 64, 1, 8);
      const billow = Math.sqrt(Math.sqrt(Math.sin(phase) ** 2 + 0.05));
      const depth = 0.05 + 0.2 * noise(y / 128, 3, 4);
      const lead = 0.93 - depth * (1 - billow) - 0.09 * noise(y / 16, 2, 32) - 0.05 * noise(y / 4, 12, 128) + 0.03;
      const wake = 0.14 * noise(y / 32, 3, 16) + 0.08 * noise(y / 8, 4, 64);
      for (let x = 0; x < STRIP_WIDE; x++) {
        const s = (x + 0.5) / STRIP_WIDE;
        const back = lead - s;
        const water = looped(grain, y * 1.4 + 30 * noise(y / 64, s * 3 + 7, 8), STRIP_LONG * 1.4, x * 0.45);
        const clump = ease(0.3, 0.75, noise(y / 8, x / 9, 64) * 0.6 + noise(y / 16, x / 23 + 9, 32) * 0.4);
        const roll = Math.exp(-(((back - 0.085) / 0.085) ** 2));
        const second = Math.exp(-(((back - 0.36 - 0.07 * noise(y / 32, 11, 16)) / 0.05) ** 2));
        const spray = ease(0.55, 0.9, noise(y / 4, x / 40, 128)) * ease(0.6, 0.15, back);
        const trough = Math.exp(-(((back - 0.23) / 0.08) ** 2));
        const foam = clamp(roll * (0.3 + 1.1 * clump) + second * clump * 0.75 + spray * 0.4);
        const body = ease(wake, wake + 0.2, s) * ease(-0.04, 0.035, back);
        const t = 0.14 + 0.34 * water + 0.14 * s - 0.16 * trough + 0.66 * foam;
        // The water behind the roll is darker than the front, so the wall has a heavy tail and a lit head.
        const depthShade = 0.5 + 0.5 * ease(0.2, 0.8, s + 0.4 * foam);
        put(out, (y * STRIP_WIDE + x) * 4, element, t, body * (0.74 + 0.2 * water + 0.36 * foam), depthShade);
      }
    }
  };
  return { out, rows };
}

/** One frame of the vortex: three arms of streaked wind wound round a calm eye, inside a soft rounded square. */
export function vortexPainter(grain: Grain, element: Element, frame: number): Painter {
  const out = blank(VORTEX_PX, VORTEX_PX);
  const half = VORTEX_PX / 2;
  const phase = frame / VORTEX_FRAMES;
  const rows = (from: number, to: number): void => {
    for (let y = from; y < to; y++) {
      const py = (y + 0.5 - half) / half;
      for (let x = 0; x < VORTEX_PX; x++) {
        const px = (x + 0.5 - half) / half;
        const r = Math.sqrt(px * px + py * py);
        const turn = Math.atan2(py, px) / (Math.PI * 2);
        const box = (Math.abs(px) ** 5 + Math.abs(py) ** 5) ** 0.2;
        const rag = 0.1 * noise(turn * 24 + phase * 24, 2, 24) + 0.05 * noise(turn * 60, 5, 60);
        const mask = ease(1 - rag * 0.6, 0.78 - rag, box);
        const u = mod(turn * 3 + r * 1.7 - phase, 1);
        const wind = looped(grain, u * 300, 300, r * 420);
        const arm = (0.5 + 0.5 * Math.cos(u * Math.PI * 2)) ** 2;
        const streak = clamp((noise(u * 4, r * 22, 4) - 0.35) * 2.2);
        const t = 0.1 + 0.36 * wind + 0.3 * arm + 0.34 * streak * arm;
        const eye = 0.35 + 0.65 * ease(0.08, 0.4, r);
        put(out, (y * VORTEX_PX + x) * 4, element, t, mask * eye * (0.22 + 0.2 * wind + 0.3 * arm + 0.22 * streak), 1 - 0.3 * ease(0.75, 1, box));
      }
    }
  };
  return { out, rows };
}

/** Side of one broken slab in the quake picture, px. */
const SLAB = 46;

interface Slab {
  /** How far to the nearest break, px. */
  edge: number;
  /** Which way this pixel lies from its slab's middle, -1 (lit, up and left) to 1. */
  lee: number;
  tone: number;
}

/** The broken slab under (x, y): the nearest of one jittered point per grid cell. Writes into `out`. */
function slabAt(x: number, y: number, out: Slab): void {
  const cx = Math.floor(x / SLAB);
  const cy = Math.floor(y / SLAB);
  let near = 1e9;
  let next = 1e9;
  for (let j = cy - 1; j <= cy + 1; j++) {
    for (let i = cx - 1; i <= cx + 1; i++) {
      const dx = x - (i + 0.15 + 0.7 * hash(i, j)) * SLAB;
      const dy = y - (j + 0.15 + 0.7 * hash(j + 57, i + 91)) * SLAB;
      // Not Math.hypot: it is many times slower, and this runs for every pixel.
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= next) continue;
      if (d < near) {
        next = near;
        near = d;
        out.lee = (dx + dy) / (d * 1.42 + 1e-6);
        out.tone = hash(i + 13, j + 29);
      } else next = d;
    }
  }
  out.edge = next - near;
}

const FISSURES = 7;
const STEPS = 256;

/** Where each long fissure runs (turns) at each of `STEPS` radii, 0 to 1.5: wandering, worked out once. */
function fissureWays(): Float32Array {
  const ways = new Float32Array(FISSURES * STEPS);
  for (let k = 0; k < FISSURES; k++) {
    for (let i = 0; i < STEPS; i++) {
      const r = (i / STEPS) * 1.5;
      ways[k * STEPS + i] = (k + hash(k, 9) * 0.6) / FISSURES + (noise(r * 7, k * 3, 4096) - 0.5) * 0.15 + (noise(r * 23, k * 3 + 1, 4096) - 0.5) * 0.05;
    }
  }
  return ways;
}

/** How near (in px) a pixel at (r, turn) is to the nearest of the long fissures running out from the middle. */
function fissure(ways: Float32Array, r: number, turn: number, half: number): number {
  const step = Math.min(STEPS - 1, Math.floor((r / 1.5) * STEPS));
  let near = 1e9;
  for (let k = 0; k < FISSURES; k++) {
    const off = Math.abs(mod(turn - (ways[k * STEPS + step] ?? 0) + 0.5, 1) - 0.5) * Math.PI * 2 * r * half;
    // Widest at the middle, pinching out before the rim.
    near = Math.min(near, off + 6 * ease(0.3, 0.55 + 0.4 * hash(k, 3), r));
  }
  return near;
}

/** The quake: ground broken into tilted slabs, long fissures from the middle and a heaved ring, inside a rough square. */
export function quakePainter(grain: Grain, element: Element): Painter {
  const out = blank(QUAKE_PX, QUAKE_PX);
  const half = QUAKE_PX / 2;
  const slab: Slab = { edge: 0, lee: 0, tone: 0 };
  const ways = fissureWays();
  const rows = (from: number, to: number): void => {
    for (let y = from; y < to; y++) {
      const py = (y + 0.5 - half) / half;
      for (let x = 0; x < QUAKE_PX; x++) {
        const px = (x + 0.5 - half) / half;
        const r = Math.sqrt(px * px + py * py);
        const turn = Math.atan2(py, px) / (Math.PI * 2) + 0.5;
        const box = Math.sqrt(Math.sqrt(Math.sqrt((px * px) ** 4 + (py * py) ** 4)));
        const rag = 0.09 * noise(turn * 32, 6, 32) + 0.05 * noise(turn * 96, 8, 96);
        const mask = ease(1 - rag * 0.5, 0.88 - rag, box);
        const soil = at(grain, x * 1.6, y * 1.6) * 0.6 + noise(x / 9, y / 9, 4096) * 0.2 + noise(x / 31, y / 31, 4096) * 0.2;
        slabAt(x + (noise(x / 17, y / 17, 4096) - 0.5) * 22, y + (noise(x / 17, y / 17 + 40, 4096) - 0.5) * 22, slab);
        // The ground is broken hardest in the middle and only here and there further out.
        const broken = ease(1.05, 0.35, r + (noise(x / 40, y / 40, 4096) - 0.5) * 0.7);
        const gap = slab.edge + 3.4 * (1 - broken);
        const split = Math.max(ease(3.6, 0.6, gap), ease(4.2, 1.2, fissure(ways, r, turn, half)));
        const lip = ease(9, 2.5, slab.edge) * broken * (1 - split);
        const heave = Math.exp(-(((box - 0.8 + rag * 0.5) / 0.1) ** 2)) * (0.35 + 0.65 * noise(x / 14, y / 14, 4096));
        const t = 0.1 + 0.44 * soil + 0.3 * heave + (slab.tone - 0.5) * 0.24 * broken - slab.lee * lip * 0.34 - 0.42 * split;
        const alpha = mask * (0.3 + 0.34 * soil + 0.26 * heave + 0.14 * broken + 0.5 * split);
        put(out, (y * QUAKE_PX + x) * 4, element, t, alpha, 1 - 0.34 * split);
      }
    }
  };
  return { out, rows };
}

export interface Stamp {
  readonly x: number;
  readonly y: number;
  /** Width in the picture, px. */
  readonly size: number;
  readonly alpha: number;
}

/**
 * Blends `art` (a debris sprite) into `out` at each stamp, turned down toward the element's palette. It only thickens what is
 * already painted and wraps across a looping axis, so stamps never leave the torn outline or show a seam.
 */
export function stamp(out: Pixels, art: Pixels, element: Element, stamps: readonly Stamp[], loop: 'x' | 'y' | 'none'): void {
  const lit = RAMPS[element][2];
  const texel = [0, 0, 0, 0];
  for (const s of stamps) {
    const k = art.w / s.size;
    const tall = art.h / k;
    for (let dy = 0; dy < tall; dy++) {
      for (let dx = 0; dx < s.size; dx++) {
        sample(art, dx * k, dy * k, k, texel);
        const alpha = ((texel[3] ?? 0) / 255) * s.alpha;
        if (alpha <= 0) continue;
        let x = Math.round(s.x - s.size / 2 + dx);
        let y = Math.round(s.y - tall / 2 + dy);
        if (loop === 'x') x = mod(x, out.w);
        if (loop === 'y') y = mod(y, out.h);
        if (x < 0 || y < 0 || x >= out.w || y >= out.h) continue;
        const i = (y * out.w + x) * 4;
        const under = (out.data[i + 3] ?? 0) / 255;
        const mix = alpha * Math.min(1, under * 2.5);
        for (let c = 0; c < 3; c++) {
          const paint = (texel[c] ?? 0) * 0.48 + (lit[c] ?? 0) * 0.14;
          out.data[i + c] = (out.data[i + c] ?? 0) * (1 - mix) + paint * mix;
        }
        out.data[i + 3] = Math.min(255, (under + mix * (1 - under)) * 255);
      }
    }
  }
}

/** The mean of the `k` by `k` texels of `art` from (x, y), colour weighted by alpha, into `to` (r, g, b, a). */
function sample(art: Pixels, x: number, y: number, k: number, to: number[]): void {
  const n = Math.max(1, Math.floor(k));
  to.fill(0);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = (Math.min(art.h - 1, Math.floor(y) + j) * art.w + Math.min(art.w - 1, Math.floor(x) + i)) * 4;
      const alpha = art.data[a + 3] ?? 0;
      for (let c = 0; c < 3; c++) to[c] = (to[c] ?? 0) + (art.data[a + c] ?? 0) * alpha;
      to[3] = (to[3] ?? 0) + alpha;
    }
  }
  const sum = to[3] ?? 0;
  for (let c = 0; c < 3; c++) to[c] = sum > 0 ? (to[c] ?? 0) / sum : 0;
  to[3] = sum / (n * n);
}

/** A repeatable 0..1 for placing stamps. */
export const scatter = (i: number, j: number): number => hash(i, j);
