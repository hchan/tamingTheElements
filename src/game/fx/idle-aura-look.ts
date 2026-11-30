import type { Box } from '../views/hero-scale';
import { tri } from '../views/pose-anim';
import type { IdleElement } from '../platform/idle-look';
import { ELEMENT_COLORS } from './element-colors';
import { hash01, mute } from './grim-fx';
import type { IdleTier } from './idle-aura-schedule';

/**
 * Idle element auras (idea idle-element-auras): what stands around a hero that is not casting. Pure geometry and timing (no
 * Phaser, no clock, no sim state, no trig, no Math.random): the arena view (idle-aura-view.ts) turns the parts into pooled
 * images and the line segments into one shared Graphics. Shape and motion code the element, not hue: fire is soft flame tongues at the shoulders and crown and
 * embers rising, air is zigzag arcs along the silhouette edge plus blinking sparks, earth is falling grit and a glowing floor
 * crack, water is beads that fall plus a slow sheen, void is diamonds drawn inward. Everything is written into preallocated
 * buffers. Reduced motion freezes the age, which gives a calm static composition.
 */

/** Which parts and line kinds each element may use. Disjoint from each other, from the ability auras and from the status icons. */
export const IDLE_SHAPES: Readonly<Record<IdleElement, readonly string[]>> = {
  fire: ['flame', 'ember', 'ash', 'smoke'],
  air: ['arc', 'spark', 'haze', 'kick', 'sonar'],
  earth: ['crack', 'grit', 'pebble', 'dust', 'leaf'],
  water: ['sheen', 'drop', 'puddle', 'ripple', 'bubble', 'mist'],
  void: ['diamond', 'glint'],
};
/** Shapes drawn as line segments; every other shape is a pooled image whose atlas frame has the shape's name. */
export const IDLE_LINE_SHAPES: readonly string[] = ['arc', 'sonar', 'crack', 'sheen'];
export const IDLE_FRAMES: readonly string[] = Object.values(IDLE_SHAPES).flat().filter((s) => !IDLE_LINE_SHAPES.includes(s));

/** Line segment kinds (the last float of a segment). */
export const LineKind = { arc: 1, crack: 2, sheen: 3, sonar: 4 } as const;
export const LINE_STRIDE = 6; // x1, y1, x2, y2, alpha, kind

export interface TierCaps {
  readonly parts: number;
  readonly bolts: number;
  readonly segs: number;
  /** Count multiplier of every particle group. */
  readonly mult: number;
}
export const TIER_CAPS: Readonly<Record<IdleTier, TierCaps>> = {
  full: { parts: 18, bolts: 2, segs: 40, mult: 1 },
  phone: { parts: 8, bolts: 1, segs: 15, mult: 0.45 },
  min: { parts: 4, bolts: 0, segs: 0, mult: 0.22 },
};
/** Four heroes at the full tier. */
export const MAX_PARTS_TOTAL = 72;
export const MAX_SEGS_TOTAL = 160;
export const HIGH_CONTRAST_PARTS = 6;
/** Summed alpha allowed over the inner 70 percent of the hero box (the face and hitbox must stay readable). */
export const INNER_ALPHA_MAX = 0.35;
export const CROWN_ALPHA_MAX = 0.3;
export const BOX_MARGIN = 0.25;

export interface IdlePart {
  x: number;
  y: number;
  /** Width in px; the atlas cell sets the aspect. */
  size: number;
  alpha: number;
  rot: number;
  frame: string;
  color: number;
  add: boolean;
  front: boolean;
}

export function makeParts(n: number): IdlePart[] {
  const a: IdlePart[] = [];
  for (let i = 0; i < n; i++) a.push({ x: 0, y: 0, size: 0, alpha: 0, rot: 0, frame: '', color: 0, add: false, front: false });
  return a;
}
export const PARTS: IdlePart[] = makeParts(MAX_PARTS_TOTAL);
export const LINES = new Float32Array(MAX_SEGS_TOTAL * LINE_STRIDE);

/** Per-hero inputs of one frame (one reusable object in the view). */
export interface IdleCtx {
  /** View ticks since the hero became active (fractional). */
  age: number;
  /** 0..1, how much the hero stands still (walking keeps 0.6 intensity). */
  stand: number;
  reduced: boolean;
  tier: IdleTier;
  /** Per-hero scatter salt, e.g. `entityId * 977 + spriteHash`. */
  salt: number;
  /** 1 east, -1 west. */
  face: number;
  /** Own-element patch under the hero: ground parts (puddle, crack, pebbles, dust) are suppressed. */
  noGround: boolean;
  highContrast: boolean;
  /** 1, or 0.4 while a status or ability aura is on the hero. */
  dim: number;
  /** Ticks since an air strike granted by the StrikeBudget began, or -1. */
  strike: number;
  /** Screen y of the crowd wall's foot: parts and lines fade out above it (WP-HF1: no ghost over the crowd). -Infinity = no wall. */
  wallY: number;
}
export function makeCtx(): IdleCtx {
  return { age: 0, stand: 1, reduced: false, tier: 'full', salt: 0, face: 1, noGround: false, highContrast: false, dim: 1, strike: -1, wallY: Number.NEGATIVE_INFINITY };
}

/** 1 below the wall's foot, 0 from 24 px above it (a jumping hero's aura must not draw over the crowd). */
export function wallFade(y: number, wallY: number): number {
  return Number.isFinite(wallY) ? sstep(wallY - 24, wallY + 8, y) : 1;
}

export const COL: Readonly<Record<IdleElement, number>> = {
  fire: mute(ELEMENT_COLORS.fire), air: mute(ELEMENT_COLORS.air), earth: mute(ELEMENT_COLORS.earth),
  water: mute(ELEMENT_COLORS.water), void: mute(ELEMENT_COLORS.void),
};
export const EMBER = mute(0xffb050, 0.7, 0.95);
export const ASH = 0x6a6560;
export const SMOKE = 0x4a4540;
export const SEAM = 0xb8862e;
export const DUST = 0x8a7e6a;
/** Earth grit, pebbles and dust share the muted earth tint (one brown family with the halo and the cracks). */
export const EARTH_DUST = mute(ELEMENT_COLORS.earth);
export const LEAF = 0x6f7f45;
export const FROST = 0x9fb4be;

/** Eight unit directions (no trig). */
export const DIRS: readonly number[] = [1, 0, 0.7071, 0.7071, 0, 1, -0.7071, 0.7071, -1, 0, -0.7071, -0.7071, 0, -1, 0.7071, -0.7071];

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const sstep = (e0: number, e1: number, v: number): number => {
  const u = clamp((v - e0) / (e1 - e0), 0, 1);
  return u * u * (3 - 2 * u);
};

/** Particle life 0..1 of group member `i`: a cycle of minP..maxP ticks with a per-member phase. Reduced motion holds mid-life. */
export function life(i: number, salt: number, t: number, minP: number, maxP: number, reduced: boolean): number {
  if (reduced) return 0.5;
  const per = minP + hash01(i, salt + 11) * (maxP - minP);
  return (t / per + hash01(i, salt + 12)) % 1;
}
/** 0 at both ends of a life, 1 from a quarter in until three quarters. */
export const env = (l: number): number => Math.min(1, tri(l) * 2);

export function put(out: IdlePart[], i: number, cap: number, x: number, y: number, size: number, alpha: number, rot: number, frame: string, color: number, add: boolean, front: boolean): number {
  const p = i < cap ? out[i] : undefined;
  if (!p) return i;
  p.x = x;
  p.y = y;
  p.size = size;
  p.alpha = alpha;
  p.rot = rot;
  p.frame = frame;
  p.color = color;
  p.add = add;
  p.front = front;
  return i + 1;
}

/** Parts the hero's tier, box size and reduced state allow for a group of `base` at full. */
export function count(base: number, c: IdleCtx, b: Box, reducedMax = base): number {
  const m = TIER_CAPS[c.tier].mult * (b.h < 40 ? 0.5 : 1);
  const n = Math.max(1, Math.round(base * m));
  return c.reduced ? Math.min(n, reducedMax) : n;
}

/** Per-hero values shared by the element helpers. */
export interface PartCtx {
  cap: number; inten: number; t: number; sc: number; front: boolean; s: number; cx: number; by: number;
}
