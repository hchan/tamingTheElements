import type { Element } from '@core/index';
import { ELEMENT_COLORS } from './element-colors';
import { hash01 } from './grim-fx';
import { STATUS_LOOKS } from './status-fx';

/**
 * Procedural feet rings for freeze, slow, speed, tide and daze (idea status-effect-ring-art; the GPU art failed two rounds, so
 * this is the ladder's procedural rung). Pure (no Phaser, no Math.random): a flattened ellipse at the feet whose SHAPE codes the
 * status without colour (ice shards, chain links, comet arcs, foam ripples, orbiting stars), muted like the baked sprites with a
 * rim nudged toward the element. The far half is drawn under the hero and the near half over it (as the Snag rope does).
 */

export const RING_STATUSES: readonly number[] = [5, 6, 7, 9, 10];
/** Daze is not a StatusId with a STATUS_LOOK; it takes a muted gold. */
export const DAZE_COLOR = 0x9a8a5a;
export const MAX_SEGS = 64;
export const MAX_MOTES = 24;
/** Hostile first, then the self buff. */
const PRIORITY: readonly number[] = [10, 5, 9, 6, 7];
const GLINT = 0xe8e4d8;
/** Art-director colours for the rings that were revised (main, glint, rim width, rim alpha). */
const LOOK: Readonly<Record<number, { c: number; g: number; w: number; a: number }>> = {
  5: { c: 0xa9b4b8, g: GLINT, w: 3, a: 0.8 },
  6: { c: 0xc9a06a, g: 0xc9a06a, w: 3, a: 1 },
  9: { c: 0x3f8f86, g: 0xcfe8e0, w: 2, a: 0.9 },
  10: { c: 0xd9b44a, g: 0xcfcfc4, w: 3, a: 0.85 },
};

/** Slow plate on a cold stage: desaturated teal / steel (frosted fill, rim, ice ticks, droplet glyph). Saturation stays under 0.6. */
export const SLOW_PLATE = { fill: 0x7f9fa8, rim: 0xa3bfc6, tick: 0xc4d6da, glyph: 0xd4e2e5 } as const;

/** Slow plate on a water floor: desaturated brass rim (contrasts with blue water) over a near-black underlay, pale half-opacity inner highlight, translucent brass fill, a dark outer outline, a baked inner shadow, ripple arcs (saturation stays under 0.6). */
export const SLOW_WATER = { edge: 0x2a2418, under: 0x14100a, hi: 0xd8c9a0, fill: 0x8a7444, ripple: 0xc2ad78, outline: 0x1c1a16, tick: 0xc8bc8a, wear: 0x3a3222 } as const;

export interface RingBody {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export interface RingSeg {
  readonly pts: readonly number[];
  readonly far: boolean;
  readonly closed: boolean;
  readonly fill: boolean;
  readonly color: number;
  readonly alpha: number;
  readonly width: number;
  /** Darker underlay stroke colour (default black, faint). */
  readonly under?: number | undefined;
}
export interface RingMote {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly a: number;
  /** Gold motes (daze); default is the pale glint. */
  readonly color?: number | undefined;
  readonly far: boolean;
}
export interface RingFrame {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly segs: readonly RingSeg[];
  readonly motes: readonly RingMote[];
}
export interface RingPalette {
  readonly base: number;
  readonly rim: number;
  readonly glint: number;
}

export function mix(a: number, b: number, t: number): number {
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** HSV saturation 0..1 (the grade guard keeps the rings under 0.6). */
export function saturation(c: number): number {
  const mx = Math.max(c >> 16, (c >> 8) & 255, c & 255);
  const mn = Math.min(c >> 16, (c >> 8) & 255, c & 255);
  return mx === 0 ? 0 : (mx - mn) / mx;
}

/** The element a status is tied to: freeze and daze are air, slow and tide water, speed follows the bearer. */
export function ringElement(status: number, bearer: Element): Element {
  return status === 5 || status === 10 ? 'air' : status === 6 || status === 9 ? 'water' : bearer;
}

export function ringPalette(status: number, bearer: Element, hc: boolean): RingPalette {
  const base = status === 10 ? DAZE_COLOR : (STATUS_LOOKS[status]?.color ?? DAZE_COLOR);
  const rim = mix(base, ELEMENT_COLORS[ringElement(status, bearer)], hc ? 0.18 : 0.25);
  return { base, rim, glint: mix(rim, GLINT, 0.4) };
}

/** At most two rings per hero, hostile first; the inner one is smaller. */
export function stackRings(statuses: readonly number[]): { status: number; scale: number }[] {
  const out: { status: number; scale: number }[] = [];
  for (const s of PRIORITY) if (statuses.includes(s) && out.length < 2) out.push({ status: s, scale: out.length === 0 ? 1 : 0.8 });
  return out;
}

const TAU = Math.PI * 2;

export interface RingArgs {
  readonly status: number;
  readonly element: Element;
  readonly id: number;
  readonly body: RingBody;
  readonly now: number;
  /** loopAlpha(): ramp-in and blink. */
  readonly alpha: number;
  /** ringFraction(): 1 at apply, 0 at expiry. */
  readonly fraction: number;
  readonly scale: number;
  readonly reduced: boolean;
  readonly highContrast: boolean;
  /** A painted plate (status-ring-art.ts) is drawn for this ring: keep only the timer arc, skip the procedural rim and shapes. */
  readonly plate?: boolean;
  /** The slow plate sits on a water floor: bolder deep-teal ring with ripples (see SLOW_WATER). */
  readonly water?: boolean;
}

const isFar = (ang: number): boolean => Math.sin(ang) < 0;

/** A 15-point spiral on the ring ellipse, turning 1.5 times out from the middle. */
function spiralPts(px: (ang: number, k: number) => [number, number], a0: number): number[] {
  const o: number[] = [];
  for (let i = 0; i <= 14; i++) o.push(...px(a0 + (i / 14) * Math.PI * 1.5, 0.25 + (i / 14) * 0.6));
  return o;
}

type Px = (ang: number, k?: number, lift?: number) => [number, number];
type Arc = (a0: number, a1: number, n: number, k?: number, wob?: number, w?: number) => number[];
type Add = (pts: readonly number[], ang: number, color: number, al: number, width: number, fill?: boolean, closed?: boolean) => void;
type Mote = (x: number, y: number, r: number, al: number, ang: number, color?: number) => void;
/** What the per-status shape helpers share (built once per ringFrame call). */
interface RingCtx {
  readonly px: Px;
  readonly arc: Arc;
  readonly add: Add;
  readonly mote: Mote;
  readonly t: number;
  readonly id: number;
  readonly reduced: boolean;
  readonly pal: RingPalette;
  readonly rimC: number;
  readonly glintC: number;
  readonly wob: number;
  readonly kr: number;
  readonly ph: number;
}

/** FREEZE: 11 short ice spikes on the floor ring (no body outline), a faint white core line, one travelling glint. */
function freezeShapes({ px, arc, add, mote, t, id, rimC }: RingCtx): void {
  for (let i = 0; i < 11; i++) {
    const ang = ((i + 0.5) / 11) * TAU + (hash01(i, id) - 0.5) * 0.12;
    const [x0, y0] = px(ang - 0.1);
    const [x1, y1] = px(ang + 0.1);
    const [mx, my] = px(ang);
    const len = 6 + hash01(i, id + 5) * 2;
    add([x0, y0, mx + Math.cos(ang) * len, my + Math.sin(ang) * len * 0.7, x1, y1], ang, rimC, 0.8, 3, true, true);
  }
  add(arc(Math.PI, TAU, 24, 0.98), -1, GLINT, 0.3, 1);
  add(arc(0, Math.PI, 24, 0.98), 1, GLINT, 0.3, 1);
  const [gx, gy] = px(t * 0.05, 1.02);
  mote(gx, gy, 2, 0.9, t * 0.05);
}

/** SLOW: one heavy umber ellipse that contracts slowly, and six ~10 px beaded drips hanging from the front arc; no waves (not tide). */
function slowShapes({ px, add, mote, t, reduced, rimC, kr }: RingCtx): void {
  for (let i = 0; i < 6; i++) {
    const u = reduced ? 0.5 : (t * 0.008 + i / 6) % 1;
    const [x, y] = px(0.45 + i * 0.45, kr);
    const len = 10 * Math.min(1, u * 3);
    const fade = 1 - u * u;
    add([x, y, x, y + len], 1, rimC, fade, 3);
    mote(x, y + len, 2, fade, 1, rimC);
  }
}

/** SPEED: six tapered comet arcs on the ellipse spinning about once per 1.2 s, tangent motes flung off. */
function speedShapes({ px, arc, add, mote, t, pal }: RingCtx): void {
  const spin = t * 0.105;
  for (let i = 0; i < 6; i++) {
    const a0 = spin + (i / 6) * TAU;
    for (let s = 0; s < 3; s++) {
      const s0 = a0 + s * 0.2;
      add(arc(s0, s0 + 0.22, 4, 1.02), s0 + 0.1, s === 2 ? pal.glint : pal.rim, 0.55 + s * 0.2, 2 + s * 1.6);
    }
    const [mx, my] = px(a0 + 0.66, 1.12);
    mote(mx, my, 1.4, 0.7, a0 + 0.66);
  }
}

/** TIDE: the wavy rim, two ripples that expand outward and fade with bright crest dots (static when reduced). */
function tideShapes({ px, arc, add, mote, t, reduced, rimC, glintC, wob, ph }: RingCtx): void {
  for (let k = 0; k < 2; k++) {
    const u = reduced ? 0.3 + k * 0.35 : (t * 0.016 + k / 2) % 1;
    const kk = 1.04 + u * 0.3;
    const al = 0.7 * (1 - u);
    add(arc(Math.PI, TAU, 28, kk, wob, ph + k), -1, rimC, al, 2);
    add(arc(0, Math.PI, 28, kk, wob, ph + k), 1, rimC, al, 2);
    for (let d = 0; d < 3; d++) {
      const ang = 0.7 + d * 2.1 + k * 1.3 + (reduced ? 0 : t * 0.01);
      const [x, y] = px(ang, kk);
      mote(x, y, 1.5, 0.9 * (1 - u), ang, glintC);
    }
  }
}

/** DAZE: a pale-grey inner swirl and four gold motes orbiting the ring. */
function dazeShapes({ px, add, mote, t, rimC, glintC }: RingCtx): void {
  const spin = t * 0.04;
  for (let k = 0; k < 2; k++) {
    const sp = spiralPts(px, spin * 1.5 + k * Math.PI);
    add(sp.slice(0, 16), 1, glintC, 0.85, 3);
    add(sp.slice(14), -1, glintC, 0.85, 3);
  }
  for (let i = 0; i < 4; i++) {
    const ang = spin + (i * TAU) / 4;
    const [x, y] = px(ang, 0.9, 4);
    mote(x, y, 2, 0.95, ang, rimC);
  }
}

/** SLOW over a painted plate: frosted translucent fill (under the hero), an outer rim, drifting ice/droplet ticks and a droplet-with-chevron glyph on the front edge (shape identifies the status, not only colour). */
function slowPlateExtras(k: { px: Px; arc: Arc; add: Add; mote: Mote; t: number; reduced: boolean; rx: number; ry: number; cx: number; cy: number; water: boolean; id: number }): void {
  const { px, arc, add, mote, t, reduced, rx, ry, cx, cy, water, id } = k;
  if (water) {
    // Over light water the pale ring vanished: brass fill and a double-width dark brass edge with a soft noisy outline (static wobble), a thin dark outer line, a baked inner shadow, a half-opacity pale highlight and slow ripples.
    const wb = 1.6 / rx;
    add(arc(0, TAU, 28, 0.95).slice(0, 58), -1, SLOW_WATER.fill, 0.32, 0, true, true);
    add(arc(Math.PI, TAU, 24, 1.13, wb, 1), -1, SLOW_WATER.outline, 0.6, 1.5);
    add(arc(0, Math.PI, 24, 1.13, wb, 1), 1, SLOW_WATER.outline, 0.7, 1.5);
    add(arc(Math.PI, TAU, 24, 1.06, wb, 2), -1, SLOW_WATER.edge, 0.9, 3);
    add(arc(0, Math.PI, 24, 1.06, wb, 2), 1, SLOW_WATER.edge, 0.95, 3);
    add(arc(0, TAU, 28, 0.91, wb, 3).slice(0, 58), -1, SLOW_WATER.under, 0.3, 3, false, true);
    add(arc(Math.PI, TAU, 24, 0.99, wb, 4), -1, SLOW_WATER.hi, 0.3, 1.5);
    add(arc(0, Math.PI, 24, 0.99, wb, 4), 1, SLOW_WATER.hi, 0.38, 1.5);
    // Shape cue for greyscale: 12 light brass ticks (at least 2 x 6 px, scaled with the ring) standing out from the dark rim, 30 degrees apart, all equally lit.
    const tickLen = Math.max(6, rx * 0.16);
    for (let i = 0; i < 12; i++) {
      const ang = (i * TAU) / 12 + 0.26;
      const [x0, y0] = px(ang, 1.0);
      const nx = Math.cos(ang) / rx;
      const ny = Math.sin(ang) / ry;
      const nl = Math.sqrt(nx * nx + ny * ny);
      const lit = reduced ? 0.95 : 0.55 + 0.4 * Math.sin((((t * 0.004 + i / 12) % 1) * Math.PI)); // a slow travelling glint; reduced motion lights all 12 equally
      add([x0, y0, x0 + (nx / nl) * tickLen, y0 + (ny / nl) * tickLen], ang, SLOW_WATER.tick, lit, 2.5);
    }
    // Faint worn-metal noise: short dark specks along the rim (static, hashed).
    for (let i = 0; i < 10; i++) {
      const ang = hash01(id, 40 + i) * TAU;
      const [x, y] = px(ang, 1.06);
      add([x, y, x + 3, y + 0.5], ang, SLOW_WATER.wear, 0.3 + 0.3 * hash01(id, 60 + i), 1);
    }
    for (let i = 0; i < 3; i++) {
      const u = reduced ? i / 3 : (t * 0.004 + i / 3) % 1;
      const a0 = i * 2.1 + 0.4;
      add(arc(a0, a0 + 1.6, 12, 0.92 - u * 0.4), a0 + 0.8, SLOW_WATER.ripple, 0.7 * Math.sin(u * Math.PI), 1.5);
    }
    return;
  }
  add(arc(0, TAU, 28, 0.95).slice(0, 58), -1, SLOW_PLATE.fill, 0.28, 0, true, true);
  // Thin dark outer line so the pale plate reads on warm fire/earth floors.
  add(arc(Math.PI, TAU, 24, 1.11), -1, SLOW_WATER.outline, 0.6, 1.5);
  add(arc(0, Math.PI, 24, 1.11), 1, SLOW_WATER.outline, 0.7, 1.5);
  add(arc(Math.PI, TAU, 24, 1.06), -1, SLOW_PLATE.rim, 0.7, 2);
  add(arc(0, Math.PI, 24, 1.06), 1, SLOW_PLATE.rim, 0.85, 2.5);
  for (let i = 0; i < 6; i++) {
    const u = reduced ? 0.4 : (t * 0.006 + i / 6) % 1;
    const ang = 0.35 + i * 1.05;
    const [x, y] = px(ang, 1.12 - u * 0.1);
    const fade = Math.sin(u * Math.PI);
    if (i % 2 === 0) add([x - 2, y - 1, x + 2, y + 1], ang, SLOW_PLATE.tick, 0.8 * fade, 1.5);
    else mote(x, y + u * 3, 1.6, 0.9 * fade, ang, SLOW_PLATE.tick);
  }
  // Glyph: teardrop with a downward chevron, centred on the front edge.
  const gx = cx + rx * 0.62;
  const gy = cy + ry * 1.12 + 1;
  const drop = [gx, gy - 6, gx + 3.5, gy - 1, gx + 3, gy + 2, gx, gy + 3.5, gx - 3, gy + 2, gx - 3.5, gy - 1];
  add(drop, 1, SLOW_PLATE.glyph, 0.95, 1.5, true, true);
  add([gx - 3, gy + 6, gx, gy + 9, gx + 3, gy + 6], 1, SLOW_PLATE.glyph, 0.95, 1.5);
}

export function ringFrame(a: RingArgs): RingFrame {
  const { body: b, status, id, alpha, reduced } = a;
  const pal = ringPalette(status, a.element, a.highContrast);
  const rx = b.w * 0.55 * a.scale;
  const ry = rx * 0.28;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h * 0.92;
  const t = reduced ? 0 : a.now + hash01(id, status) * 100;
  const segs: RingSeg[] = [];
  const motes: RingMote[] = [];
  const bold = a.highContrast ? 2 : 0;
  const px = (ang: number, k = 1, lift = 0): [number, number] => [cx + Math.cos(ang) * rx * k, cy + Math.sin(ang) * ry * k - lift];
  const arc = (a0: number, a1: number, n: number, k = 1, wob = 0, w = 0): number[] => {
    const o: number[] = [];
    for (let i = 0; i <= n; i++) {
      const ang = a0 + ((a1 - a0) * i) / n;
      const [x, y] = px(ang, k * (1 + (wob ? Math.sin(ang * 8 + w) * wob : 0)));
      o.push(x, y);
    }
    return o;
  };
  const add = (pts: readonly number[], ang: number, color: number, al: number, width: number, fill = false, closed = false): void => {
    if (segs.length < MAX_SEGS) segs.push({ pts, far: isFar(ang), closed, fill, color, alpha: al * alpha, width: width + bold });
  };
  const mote = (x: number, y: number, r: number, al: number, ang: number, color?: number): void => {
    if (motes.length < MAX_MOTES) motes.push({ x, y, r, a: al * alpha, far: isFar(ang), color });
  };
  // Shared: the rim (two halves) and the inner timer arc that drains with the status (a cue that is not colour).
  const o = LOOK[status];
  const rimC = o?.c ?? pal.rim;
  const glintC = a.plate && status === 6 ? SLOW_PLATE.glyph : (o?.g ?? pal.glint);
  const wob = status === 9 ? 2 / rx : 0;
  const kr = status === 6 && !reduced ? 1 - 0.08 * ((t * 0.01) % 1) : 1;
  const ph = t * 0.1;
  if (!a.plate) {
    add(arc(Math.PI, TAU, 24, kr, wob, ph), -1, rimC, o ? o.a : 0.8, o?.w ?? 3.5);
    add(arc(0, Math.PI, 24, kr, wob, ph), 1, rimC, o ? o.a : 1, o?.w ?? 4);
  }
  if (a.highContrast && !a.plate) add(arc(0, Math.PI, 20, 0.97), 1, GLINT, 0.5, 1);
  const f = Math.max(0, Math.min(1, a.fraction));
  if (f > 0) add(arc(-Math.PI / 2, -Math.PI / 2 + f * TAU, 24, 0.8), 1, glintC, status === 9 ? 0.3 : 0.7, 2.5);

  if (a.plate) {
    const water = status === 6 && a.water === true;
    if (status === 6) slowPlateExtras({ px, arc, add, mote, t, reduced, rx, ry, cx, cy, water, id });
    return { cx, cy, rx, ry, segs: water ? segs.map((g) => (g.width > 0 && g.color === SLOW_WATER.edge ? { ...g, under: SLOW_WATER.under } : g)) : segs, motes };
  }

  const k: RingCtx = { px, arc, add, mote, t, id, reduced, pal, rimC, glintC, wob, kr, ph };
  if (status === 5) freezeShapes(k);
  else if (status === 6) slowShapes(k);
  else if (status === 7) speedShapes(k);
  else if (status === 9) tideShapes(k);
  else if (status === 10) dazeShapes(k);
  // Dark centre (the approved textured rings have a dark hole): one filled flat ellipse, far side so it sits under the hero.
  segs.unshift({ pts: arc(0, TAU, 24, 0.9).slice(0, 48), far: true, closed: true, fill: true, color: 0x000000, alpha: 0.3 * alpha, width: 0 });
  const under = status === 5 ? 0x2a3036 : status === 6 ? 0x1a0f08 : undefined;
  return { cx, cy, rx, ry, segs: segs.slice(0, MAX_SEGS - 1).map((g) => (under !== undefined && g.width > 0 ? { ...g, under } : g)), motes };
}
