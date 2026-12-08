import { StatusId } from '@core/index';
import { clamp01 } from '../views/pose-math';

/**
 * Buff auras and the heal pop (ideas/done/ability-graphics-audit-defects): Rock Armour, Adrenaline and Fire Dance had no
 * body effect, only a HUD chip. Pure geometry (no Phaser): each buff gets its own SHAPE (plates, chevrons, flames) so it never
 * relies on colour, drawn with a dark outline for contrast. Reduced motion: the same shapes, held still.
 */
export type AuraShape = 'plates' | 'chevrons' | 'flames';
export interface AuraKind {
  readonly kind: string;
  readonly status: number;
  readonly shape: AuraShape;
  readonly color: number;
}

export const AURAS: readonly AuraKind[] = [
  { kind: 'rockArmour', status: StatusId.rockArmour, shape: 'plates', color: 0xa89572 },
  { kind: 'adrenaline', status: StatusId.adrenaline, shape: 'chevrons', color: 0xc9a845 },
  { kind: 'fireDance', status: StatusId.fireDance, shape: 'flames', color: 0xc8581a },
];

export interface AuraPoly {
  readonly pts: readonly number[];
  readonly color: number;
}
export interface AuraBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The polygons of one aura around a character box, `age` view ticks after it first appeared. */
export function auraPolys(a: AuraKind, b: AuraBox, age: number, reduced: boolean): AuraPoly[] {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const t = reduced ? 0 : age;
  const out: AuraPoly[] = [];
  if (a.shape === 'plates') {
    // Four armour plates orbiting the body (slow turn), each a rotated square.
    const rx = b.w * 0.75;
    const ry = b.h * 0.6;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + t * 0.03;
      const px = cx + Math.cos(ang) * rx;
      const py = cy + Math.sin(ang) * ry;
      const r = 13;
      out.push({ color: a.color, pts: [px, py - r, px + r, py, px, py + r, px - r, py] });
    }
  } else if (a.shape === 'chevrons') {
    // Three upward chevrons rising along each flank, wrapping to the bottom.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const rise = (t * 1.2 + i * (b.h / 3)) % b.h;
        const px = cx + side * (b.w / 2 + 12);
        const py = b.y + b.h - rise;
        out.push({ color: a.color, pts: [px - 9, py + 4, px, py - 6, px + 9, py + 4, px + 9, py + 10, px, py, px - 9, py + 10] });
      }
    }
  } else {
    // Flame tongues licking up around the feet, each flickering in height.
    for (let i = 0; i < 5; i++) {
      const px = b.x + (b.w * (i + 0.5)) / 5;
      const base = b.y + b.h;
      const flick = reduced ? 0 : Math.sin(age * 0.35 + i * 1.7) * 5;
      out.push({ color: a.color, pts: [px - 7, base, px, base - 26 - flick, px + 7, base] });
    }
  }
  return out;
}

export const POP_TICKS = 60;
/** Pop height gained and alpha left after `age` view ticks (reduced motion: no rise, still fades out). */
export function popLook(age: number, reduced: boolean): { dy: number; alpha: number } {
  const k = clamp01(age / POP_TICKS);
  return { dy: reduced ? 0 : -34 * k, alpha: k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4 };
}

/** Snag cast cue (the throw has no sim event until it hits): a rope lash flung along the aim, then fading. */
export const SNAG_SPRITE = 'entanglingVines';
export const SNAG_ROPE_COLOR = 0x8f7348;
export const SNAG_REACH = 240;
export const LASH_TICKS = 24;
const LASH_GROW_TICKS = 6;
const LASH_SEGS = 12;

export interface Lash {
  /** Polyline x,y pairs: a wavy rope from the caster to its knot. */
  readonly pts: number[];
  /** Knot (a ring at the rope end): centre and radius. */
  readonly knot: { x: number; y: number; r: number };
  readonly alpha: number;
}

/**
 * The lash `age` view ticks after the cast, from (x, y) along dir8 `dir` (0 east, 2 north, 4 west, 6 south). It grows over a few
 * ticks and wriggles (reduced motion: full length, straight-ish and still), then fades; undefined once over.
 */
export function snagLash(x: number, y: number, dir: number, age: number, reduced: boolean): Lash | undefined {
  if (age < 0 || age > LASH_TICKS) return undefined;
  const a = (dir * Math.PI) / 4;
  const dx = Math.cos(a);
  const dy = -Math.sin(a);
  const len = reduced ? SNAG_REACH : SNAG_REACH * Math.min(1, (age + 1) / LASH_GROW_TICKS);
  const pts: number[] = [];
  for (let i = 0; i <= LASH_SEGS; i++) {
    const f = i / LASH_SEGS;
    const wob = Math.sin(f * 9 + (reduced ? 0 : age * 0.9)) * 10 * f * (1 - f) * 4;
    pts.push(x + dx * len * f - dy * wob, y + dy * len * f + dx * wob);
  }
  const k = LASH_SEGS * 2;
  const alpha = age < LASH_TICKS * 0.5 ? 1 : 1 - (age - LASH_TICKS * 0.5) / (LASH_TICKS * 0.5);
  return { pts, knot: { x: pts[k] ?? x, y: pts[k + 1] ?? y, r: 14 }, alpha };
}

/** Talon Rake slash (procedural: the generated art failed two rounds): three tapered, curved claw arcs that sweep in, then fade. */
export const RAKE_SPRITE = 'talonRake';
export const RAKE_TICKS = 12;
const RAKE_SWEEP_TICKS = 3;
const RAKE_SEGS = 8;
export const RAKE_CORE_COLOR = 0xe6d9b8;
export const RAKE_OUTLINE_COLOR = 0x1a120a;

export interface Slash {
  /** Closed outline polygon x,y pairs (tapered at both ends). */
  readonly pts: number[];
  /** The bright core: the same arc at about 0.45x the width. */
  readonly core: number[];
  readonly alpha: number;
}

const RAKE_CORE_WIDTH = 0.45;

/** One closed ribbon along the arc of claw `k` (-1..1), `width` scaling its half-thickness. */
function rakeRibbon(cx: number, cy: number, dx: number, dy: number, reach: number, k: number, sweep: number, width: number): number[] {
  const off = k * 11;
  const bow = 14 - Math.abs(k) * 3;
  const fwd: number[] = [];
  const back: number[] = [];
  const n = Math.max(2, Math.ceil(RAKE_SEGS * sweep));
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * sweep;
    const along = (f - 0.5) * reach;
    const side = off + Math.sin(f * Math.PI) * bow - bow / 2;
    const half = (Math.sin(f * Math.PI) * 4 + 0.4) * width;
    const px = cx + dx * along - dy * side;
    const py = cy + dy * along + dx * side;
    fwd.push(px - dy * half, py + dx * half);
    back.unshift(py - dx * half);
    back.unshift(px + dy * half);
  }
  return [...fwd, ...back];
}

/**
 * The three claw slashes `age` view ticks after the box appeared, centred on (cx, cy), `reach` long, along dir8 `dir`. Each is a
 * bowed arc, thickest mid-way, offset sideways so the three read as parallel claws. They sweep out over a few ticks and fade
 * (reduced motion: fully drawn at once, still fading). Empty once over.
 */
export function rakeSlashes(cx: number, cy: number, dir: number, reach: number, age: number, reduced: boolean): Slash[] {
  if (age < 0 || age > RAKE_TICKS) return [];
  const a = (dir * Math.PI) / 4;
  const dx = Math.cos(a);
  const dy = -Math.sin(a);
  const sweep = reduced ? 1 : Math.min(1, (age + 1) / RAKE_SWEEP_TICKS);
  const alpha = age < RAKE_TICKS / 3 ? 1 : 1 - (age - RAKE_TICKS / 3) / ((RAKE_TICKS * 2) / 3);
  const out: Slash[] = [];
  for (let k = -1; k <= 1; k++) {
    out.push({ pts: rakeRibbon(cx, cy, dx, dy, reach, k, sweep, 1), core: rakeRibbon(cx, cy, dx, dy, reach, k, sweep, RAKE_CORE_WIDTH), alpha });
  }
  return out;
}

export const ROCK_SPRITE = 'hurlRock';
export const ROCK_COLOR = 0x4b4238;
export const DEBRIS_COUNT = 5;
const DEBRIS_LIFE = 12;

export interface Debris {
  /** Small tumbling quad x,y pairs. */
  readonly pts: number[];
  readonly alpha: number;
}

/**
 * Dust and chips trailing a thrown rock at (x, y) flying along dir8 `dir`: each bit is shed behind it, drifts down and tumbles
 * for DEBRIS_LIFE ticks. Positions come from `tick` and `seed` only (no randomness). Reduced motion: none (a trail of moving bits has no still form).
 */
export function rockDebris(x: number, y: number, dir: number, tick: number, seed: number, reduced: boolean): Debris[] {
  if (reduced) return [];
  const a = (dir * Math.PI) / 4;
  const dx = Math.cos(a);
  const dy = -Math.sin(a);
  const out: Debris[] = [];
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const life = (tick + i * 3 + seed) % DEBRIS_LIFE;
    const k = life / DEBRIS_LIFE;
    const wob = ((((seed + i) * 2654435761) >>> 8) % 100) / 100 - 0.5;
    const back = 6 + life * 3.2;
    const drift = k * k * 14;
    const px = x - dx * back - dy * wob * 22 * (0.4 + k);
    const py = y - dy * back + dx * wob * 22 * (0.4 + k) + drift;
    const r = (i % 2 === 0 ? 4 : 2.5) * (1 - k * 0.5);
    const rot = k * 6 + i;
    const c = Math.cos(rot) * r;
    const s = Math.sin(rot) * r;
    out.push({ pts: [px - c, py - s, px + s, py - c, px + c, py + s, px - s, py + c], alpha: 0.75 * (1 - k) });
  }
  return out;
}

/** Lure Orb pulse: concentric rings contracting toward the orb (procedural). */
export const LURE_SPRITE = 'lureOrb';
const LURE_PERIOD = 16;
export const LURE_RING_COUNT = 3;
const LURE_COLORS: readonly [number, number] = [0x5f9a92, 0xb8924a];
export const LURE_OUTLINE_COLOR = 0x10100c;

export interface LureRing {
  readonly r: number;
  readonly alpha: number;
  readonly color: number;
}

/**
 * The orb's rings at `tick`: each ring starts far out and shrinks to the orb over LURE_PERIOD ticks, staggered so 3 are always
 * visible, fading in as they close. `base` is the orb radius. Reduced motion: static rings at fixed radii.
 */
export function lureRings(base: number, tick: number, seed: number, reduced: boolean): LureRing[] {
  const out: LureRing[] = [];
  for (let i = 0; i < LURE_RING_COUNT; i++) {
    const k = reduced ? (i + 0.5) / LURE_RING_COUNT : ((tick + seed + (i * LURE_PERIOD) / LURE_RING_COUNT) % LURE_PERIOD) / LURE_PERIOD;
    out.push({ r: base * (1 + 2.2 * (1 - k)), alpha: reduced ? 0.5 : 0.15 + 0.6 * k, color: LURE_COLORS[i % 2] ?? 0x5f9a92 });
  }
  return out;
}

/** Hoof Crash ground shockwave (procedural): a flat ellipse ring expanding along the floor, plus chips kicked up. */
export const HOOF_SPRITE = 'hoofCrash';
export const HOOF_TICKS = 14;
export const HOOF_CHIPS = 6;
export const HOOF_COLOR = 0xa8916a;
/** The ring spans this many box half-widths at its peak, so it clears the fighters standing over the box (it was hidden under them at 1x). */
export const HOOF_REACH_MUL = 2.6;
/** Ring line width and the share of the ring alpha used for the dust fill inside it. */
export const HOOF_RING_W = 6;
export const HOOF_FILL = 0.35;
/** Pale ring colour: the sand-brown HOOF_COLOR vanished against the tan ground, a cream ring with a dark edge reads. */
export const HOOF_RING_COLOR = 0xf2e0b0;

export interface Shockwave {
  /** Ring centre-relative radii (rx wide, ry flat) and alpha, or undefined once over. */
  readonly rx: number;
  readonly ry: number;
  readonly alpha: number;
  /** Chip quads (x,y pairs) with their own alpha. */
  readonly chips: readonly { pts: number[]; alpha: number }[];
}

/** The shockwave `age` ticks after the box appeared, at floor point (x, y), `reach` max half-width. Reduced motion: no chips lift, ring held at 70%. */
export function hoofShockwave(x: number, y: number, reach: number, age: number, seed: number, reduced: boolean): Shockwave | undefined {
  if (age < 0 || age > HOOF_TICKS) return undefined;
  const t = age / HOOF_TICKS;
  const grow = reduced ? 0.7 : 0.4 + 0.6 * (1 - (1 - t) * (1 - t));
  const rx = reach * HOOF_REACH_MUL * grow;
  const chips: { pts: number[]; alpha: number }[] = [];
  for (let i = 0; i < HOOF_CHIPS; i++) {
    const h = ((((seed + i * 7 + 1) * 2654435761) >>> 8) % 100) / 100;
    const dirX = (i / (HOOF_CHIPS - 1) - 0.5) * 2;
    const cx = x + dirX * rx * (0.5 + h * 0.5);
    const rise = reduced ? 6 : 4 * age * (1 - t) * (0.6 + h);
    const cy = y - rise + (reduced ? 0 : t * t * 10);
    const r = 4 + h * 3.5;
    const rot = reduced ? i : t * 5 + i;
    const c = Math.cos(rot) * r;
    const s = Math.sin(rot) * r;
    chips.push({ pts: [cx - c, cy - s, cx + s, cy - c, cx + c, cy + s, cx - s, cy + c], alpha: 0.8 * (1 - t) });
  }
  return { rx, ry: rx * 0.28, alpha: 0.95 * (1 - t * t), chips };
}

/**
 * Where an fx box is drawn along one axis: a flying projectile blends px -> x by `frame` like its sprite, but a melee box never
 * sets px/py (they stay 0), so it is drawn at x/y as is (as projectile-view.ts does with alpha 1).
 */
export function fxPos(prev: number, now: number, melee: boolean, frame: number): number {
  return melee ? now : prev + (now - prev) * frame;
}
