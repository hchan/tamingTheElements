import type { Element } from '@core/index';
import { clamp01 } from '../views/pose-math';

/** Pure view-only hit-feel rules (element spark shapes, KO punch-in). No Phaser, no sim state. */

export interface SparkStyle {
  /** Multiplier on the burst travel distance. */
  readonly reach: number;
  /** Dot radius in logical px. */
  readonly radius: number;
  /** Dot life in ms. */
  readonly lifeMs: number;
  /** Extra vertical travel in px (negative rises, positive falls). */
  readonly drift: number;
}

/** Per-element spark: fire embers rise, air streaks wide and fast, earth chips fall short and heavy, water drops fall, void lingers. */
export const SPARK_STYLE: Readonly<Record<Element, SparkStyle>> = {
  fire: { reach: 1, radius: 3, lifeMs: 280, drift: -14 },
  air: { reach: 1.5, radius: 3, lifeMs: 200, drift: 0 },
  earth: { reach: 0.7, radius: 5, lifeMs: 260, drift: 10 },
  water: { reach: 1, radius: 3.5, lifeMs: 300, drift: 12 },
  void: { reach: 0.8, radius: 4, lifeMs: 360, drift: -4 },
};
export const DEFAULT_SPARK_STYLE: SparkStyle = { reach: 1, radius: 4, lifeMs: 250, drift: 0 };

export function sparkStyleFor(element: Element | undefined): SparkStyle {
  return element ? SPARK_STYLE[element] : DEFAULT_SPARK_STYLE;
}

/** KO punch-in: the camera eases in by this much over the pan framing, then back out. */
export const KO_PUNCH_ZOOM = 1.12;
export const KO_PUNCH_MS = 700;

/** Zoom multiplier `ageMs` after the KO: a smooth bell from 1 up to KO_PUNCH_ZOOM and back to 1; 1 outside the window or when reduced. */
export function koPunchZoom(ageMs: number, reduced: boolean): number {
  if (reduced || !Number.isFinite(ageMs) || ageMs <= 0 || ageMs >= KO_PUNCH_MS) return 1;
  const t = ageMs / KO_PUNCH_MS;
  const bell = Math.sin(Math.PI * t) ** 2;
  return 1 + (KO_PUNCH_ZOOM - 1) * bell;
}

/** KO desaturation wash: the picture drains toward grey on the final blow, then colour seeps back. */
export const KO_WASH_MS = 1100;
export const KO_WASH_PEAK = 0.7;
export const KO_WASH_RISE_MS = 120;

/** Desaturation 0..KO_WASH_PEAK `ageMs` after the KO: a fast drain, then a slow ease back; 0 outside the window or when reduced. */
export function koWashStrength(ageMs: number, reduced: boolean): number {
  if (reduced || !Number.isFinite(ageMs) || ageMs <= 0 || ageMs >= KO_WASH_MS) return 0;
  if (ageMs < KO_WASH_RISE_MS) return KO_WASH_PEAK * (ageMs / KO_WASH_RISE_MS);
  const t = (ageMs - KO_WASH_RISE_MS) / (KO_WASH_MS - KO_WASH_RISE_MS);
  return KO_WASH_PEAK * (1 - t) ** 2;
}

/** Hit shockwave ring: a painted element-coloured ripple on heavy hits (strength 2), supers (3) and the KO (weight 4). */
export const RING_MS = 420;
export const RING_POOL = 4;
/** Hit strength at which a ring plays. */
export const RING_MIN_STRENGTH = 2;
/** Ring weight of the KO blow. */
export const RING_KO_WEIGHT = 4;

export interface RingFrame {
  /** Ring radius in logical px. */
  readonly radius: number;
  /** Overall alpha 0..1. */
  readonly alpha: number;
  /** Stroke width in logical px. */
  readonly width: number;
}

/** Ring reach in logical px by weight. */
export function ringReach(weight: number): number {
  return weight >= RING_KO_WEIGHT ? 150 : weight >= 3 ? 110 : 80;
}

/** The ring `ageMs` in (null once done): eases out to full reach while thinning and fading. */
export function ringFrame(ageMs: number, weight: number): RingFrame | null {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= RING_MS) return null;
  const t = ageMs / RING_MS;
  const out = 1 - (1 - t) ** 3;
  return { radius: 12 + (ringReach(weight) - 12) * out, alpha: (1 - t) ** 1.5, width: Math.max(1, (weight >= RING_KO_WEIGHT ? 7 : 5) * (1 - t)) };
}

/** Super-hit impact (renderer only): an oversized gold damage number scaled by the share of the victim's life, plus one screen flash per super. */
export const SUPER_NUMBER_COLOR = '#d9b24c';
export const SUPER_NUMBER_POOL = 3;
export const SUPER_NUMBER_MS = 900;
/** How far the gold number climbs over its life (world px). */
export const SUPER_NUMBER_RISE_PX = 46;
/** A gold number landing within this many ms and px of a live one merges into it (one number per spot, r19). */
export const SUPER_NUMBER_MERGE_MS = 600;
export const SUPER_NUMBER_MERGE_PX = 140;
/** Life share assumed when the victim's max life is unknown. */
export const SUPER_FRACTION_FALLBACK = 0.15;
/** Extra gold sparks thrown with a super hit. */
export const SUPER_GOLD_SPARKS = 12;

/** Share of the victim's max life a hit took, 0..1 (SUPER_FRACTION_FALLBACK without a usable max). */
export function lifeFraction(amount: number, maxLife: number | undefined): number {
  if (maxLife === undefined || !Number.isFinite(maxLife) || maxLife <= 0 || !Number.isFinite(amount)) return SUPER_FRACTION_FALLBACK;
  return clamp01(amount / maxLife);
}

/** Font size in logical px of the super number: 44 up to 92 as the hit takes 0 to 30+ percent of the victim's life. */
export function superNumberSize(fraction: number): number {
  const f = Math.min(0.3, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  return Math.round(44 + (92 - 44) * (f / 0.3));
}

export interface SuperNumberFrame {
  /** Scale on the base size: a fast overshoot pop settling to 1 (always 1 when reduced). */
  readonly scale: number;
  /** Upward travel in px (0 when reduced). */
  readonly rise: number;
  readonly alpha: number;
}

/** The super number `ageMs` in (null once done): pops in, holds, then rises and fades. Reduced motion holds still and just fades. */
export function superNumberFrame(ageMs: number, reduced: boolean): SuperNumberFrame | null {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= SUPER_NUMBER_MS) return null;
  const t = ageMs / SUPER_NUMBER_MS;
  const alpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
  if (reduced) return { scale: 1, rise: 0, alpha };
  const pop = ageMs < 140 ? 1 + 0.45 * Math.sin((Math.PI * ageMs) / 140) : 1;
  return { scale: pop, rise: SUPER_NUMBER_RISE_PX * (1 - (1 - t) ** 2), alpha };
}

/** Peak alpha and length of the super screen flash (a pale pulse well under the 3-flashes-a-second rule: one per super). */
export const SUPER_FLASH_PEAK = 0.3;
export const SUPER_FLASH_MS = 150;
/** Minimum view ticks between two super screen flashes (a super lands five hits 6 ticks apart; only the first flashes). */
export const SUPER_FLASH_GAP_TICKS = 50;

/** Screen-flash alpha `ageMs` after a super hit: instant peak, linear fall; 0 outside the window. */
export function superFlashAlpha(ageMs: number): number {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= SUPER_FLASH_MS) return 0;
  return SUPER_FLASH_PEAK * (1 - ageMs / SUPER_FLASH_MS);
}

/** KO chromatic split: red and blue fringe apart for a beat at the KO peak. Subtle: the offset is a fraction of the screen width, growing towards the edges. */
export const KO_SPLIT_MS = 260;
export const KO_SPLIT_PEAK = 0.003;
const KO_SPLIT_RISE_MS = 40;

/** Split offset (fraction of screen width, 0..KO_SPLIT_PEAK) `ageMs` after the KO: a near-instant rise, then a quick ease back; 0 outside the window or when reduced. */
export function koSplitAmount(ageMs: number, reduced: boolean): number {
  if (reduced || !Number.isFinite(ageMs) || ageMs <= 0 || ageMs >= KO_SPLIT_MS) return 0;
  if (ageMs < KO_SPLIT_RISE_MS) return KO_SPLIT_PEAK * (ageMs / KO_SPLIT_RISE_MS);
  const t = (ageMs - KO_SPLIT_RISE_MS) / (KO_SPLIT_MS - KO_SPLIT_RISE_MS);
  return KO_SPLIT_PEAK * (1 - t) ** 2;
}

/**
 * Plain-hit weight (QA r34, view only): a directional spark fan, a victim squash-and-recoil and a small camera nudge on every
 * hit, scaled by strength 0..3 (light, medium, heavy, super). Presentation only: it reads `hitConfirmed` and never feeds the sim.
 */

/** Spark streaks thrown by strength (light, medium, heavy, super). */
export const STREAKS_BY_STRENGTH = [4, 6, 8, 9] as const;
export const STREAK_MS = 260;
export const STREAK_POOL = 24;

export interface StreakFrame {
  /** Distance of the streak's tail and head from the impact point, logical px. */
  readonly from: number;
  readonly to: number;
  /** Line width at the head's base, logical px. */
  readonly width: number;
  readonly alpha: number;
}

/** Head reach of a streak by strength. */
const STREAK_REACH = [58, 78, 104, 136] as const;

/** One streak `ageMs` in (null once done): a fast dart out whose tail catches up, thinning and fading. `unit` 0..1 varies reach between streaks. */
export function streakFrame(ageMs: number, strength: number, unit: number): StreakFrame | null {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= STREAK_MS) return null;
  const s = Math.min(3, Math.max(0, Math.floor(Number.isFinite(strength) ? strength : 0)));
  const reach = (STREAK_REACH[s] ?? 34) * (0.7 + 0.3 * clamp01(unit));
  const t = ageMs / STREAK_MS;
  const head = 1 - (1 - Math.min(1, t * 2.2)) ** 3;
  const tail = t * t;
  return { from: 6 + reach * Math.min(tail, head * 0.9), to: 6 + reach * head, width: (4.5 + s * 1.2) * (1 - t), alpha: (1 - t) ** 1.4 };
}

/** Streak directions as angle offsets (radians) from the attack axis, widest last; fixed, so a replay draws the same fan. */
export const STREAK_FAN: readonly number[] = [0, -0.35, 0.35, -0.7, 0.7, -1.05, 1.05, -1.4, 1.4];

export const RECOIL_TICKS = 10;
const SQUASH = [0.18, 0.23, 0.29, 0.36] as const;
const PUSH_PX = [9, 11, 14, 18] as const;

interface RecoilPose {
  /** Horizontal push in px along the attack direction. */
  readonly dx: number;
  /** Width and height scale (feet-anchored): squashed across the blow, stretched up. */
  readonly sx: number;
  readonly sy: number;
}

/** Neutral pose. */
export const NO_RECOIL: RecoilPose = { dx: 0, sx: 1, sy: 1 };

/** The victim's pose `ageTicks` after a hit from `dirX` (-1 or 1): a quick squash and shove that springs back. Reduced motion: no change. */
export function recoilPose(ageTicks: number, strength: number, dirX: number, reduced: boolean): RecoilPose {
  if (reduced || !Number.isFinite(ageTicks) || ageTicks < 0 || ageTicks >= RECOIL_TICKS) return NO_RECOIL;
  const s = Math.min(3, Math.max(0, Math.floor(Number.isFinite(strength) ? strength : 0)));
  const t = ageTicks / RECOIL_TICKS;
  // Snaps to full on the first frame and holds a beat (the blow lands, it does not ease in), then springs back.
  const env = t < 0.2 ? 1 : (1 - (t - 0.2) / 0.8) ** 2;
  const a = (SQUASH[s] ?? 0) * env;
  return { dx: (dirX < 0 ? -1 : 1) * (PUSH_PX[s] ?? 0) * env, sx: 1 - a, sy: 1 + a * 0.75 };
}

/**
 * Render-side hit-stop (QA r35): on a landed hit the view holds the fighters' pose and animation clocks for this many ms while
 * the sim keeps ticking, so the blow reads as a beat (about 4-7 frames at 60 Hz, QA r38: visible freeze frames). Light, medium, heavy, super. Wall-clock, view
 * only; never feeds the sim.
 */
export const POSE_HOLD_MS = [70, 85, 100, 120] as const;
/** Extra camera-shake intensity by strength (multiplier on `SHAKE_BY_STRENGTH`, so light hits no longer feel the same as before). */
export const SHAKE_BOOST = [1.5, 1.4, 1.25, 1] as const;

/** Pose hold in ms for a hit of `strength`; 0 under reduced motion or for a bad strength. */
export function poseHoldMs(strength: number, reduced: boolean): number {
  if (reduced || !Number.isFinite(strength)) return 0;
  return POSE_HOLD_MS[Math.min(3, Math.max(0, Math.floor(strength)))] ?? 0;
}

/** Shake-intensity multiplier by strength (1 for a bad strength). */
export function shakeBoost(strength: number): number {
  if (!Number.isFinite(strength)) return 1;
  return SHAKE_BOOST[Math.min(3, Math.max(0, Math.floor(strength)))] ?? 1;
}

/** Contact core (QA r38, r39: smaller and element-tinted, so it no longer hides the foe's face): an additive flash at the impact point for the first frames of a hit, by strength. */
export const CORE_MS = 130;
const CORE_RADIUS = [20, 26, 34, 44] as const;

interface CoreFrame {
  /** Radius in logical px. */
  readonly radius: number;
  readonly alpha: number;
}

/** The contact core `ageMs` in (null once done): full size and brightness at once, then shrinking and fading. */
export function coreFrame(ageMs: number, strength: number): CoreFrame | null {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= CORE_MS) return null;
  const s = Math.min(3, Math.max(0, Math.floor(Number.isFinite(strength) ? strength : 0)));
  const t = ageMs / CORE_MS;
  return { radius: (CORE_RADIUS[s] ?? 26) * (1 - 0.45 * t), alpha: (1 - t) ** 1.3 };
}

/** Mixes `color` towards white by `k` 0..1 (the core's pale tint of the element colour). */
export function tintTowardsWhite(color: number, k: number): number {
  const m = (c: number): number => Math.round(c + (255 - c) * clamp01(k));
  return (m((color >> 16) & 255) << 16) | (m((color >> 8) & 255) << 8) | m(color & 255);
}

/**
 * Attacker lunge (QA r39): the attacker steps a few px towards the foe as the blow lands and eases back, by strength. Presentation
 * only, drawn after the pose layer like the recoil; reduced motion: none.
 */
export const LUNGE_TICKS = 8;
const LUNGE_PX = [4, 5, 7, 9] as const;

/** Forward offset in px (towards `dirX` -1 or 1) of the attacker `ageTicks` after its hit landed: out fast, then back. */
export function lungeOffset(ageTicks: number, strength: number, dirX: number, reduced: boolean): number {
  if (reduced || !Number.isFinite(ageTicks) || ageTicks < 0 || ageTicks >= LUNGE_TICKS) return 0;
  const s = Math.min(3, Math.max(0, Math.floor(Number.isFinite(strength) ? strength : 0)));
  const t = ageTicks / LUNGE_TICKS;
  const env = t < 0.25 ? 1 : (1 - (t - 0.25) / 0.75) ** 2;
  return (dirX < 0 ? -1 : 1) * (LUNGE_PX[s] ?? 0) * env;
}

/** Damage pop (QA r38): a larger copy of the plain hit number that punches in on contact, then gives way to the HUD number. */
export const POP_MS = 640;
/** A pop landing within this many ms and px of a live one merges into it (one growing total, not a stack of overlapping numbers). */
const POP_MERGE_MS = 420;
const POP_MERGE_PX = 110;
export const POP_POOL = 6;
const POP_SIZE = [38, 44, 52, 0] as const;

export interface PopFrame {
  /** Scale on the base size: starts big and settles to 1. */
  readonly scale: number;
  readonly alpha: number;
}

/** The pop `ageMs` in (null once done): a fast shrink from 1.6x to 1x, held as the hit's one floating number, then a fade. */
export function popFrame(ageMs: number): PopFrame | null {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= POP_MS) return null;
  const k = Math.min(1, ageMs / 90);
  const scale = 1.6 - 0.6 * (1 - (1 - k) ** 3);
  return { scale, alpha: ageMs < 400 ? 1 : 1 - (ageMs - 400) / (POP_MS - 400) };
}

/** True when a new pop at (`dx`, `dy`) from a live pop of age `ageMs` should merge into it. */
export function popMerges(ageMs: number, dx: number, dy: number): boolean {
  return ageMs >= 0 && ageMs < POP_MERGE_MS && Math.abs(dx) < POP_MERGE_PX && Math.abs(dy) < POP_MERGE_PX;
}

/** Vertical step (px) between pops that overlap in time and space but did not merge, and the most steps stacked. */
export const POP_STAGGER_PX = 34;
export const POP_STAGGER_MAX = 3;

/** True when a pop at (`dx`, `dy`) from another live pop would print over it (same spot, any age). */
export function popNear(dx: number, dy: number): boolean {
  return Math.abs(dx) < POP_MERGE_PX && Math.abs(dy) < POP_MERGE_PX;
}

/** The y offset (negative = up) for a new pop with `near` live pops around its spot: one step each, at most POP_STAGGER_MAX. */
export function popStaggerY(near: number): number {
  return -POP_STAGGER_PX * Math.min(POP_STAGGER_MAX, Math.max(0, near));
}

/** Font size of the pop for a hit `strength` 0..2 (0: none, supers have their own gold number). */
export function popSize(strength: number): number {
  if (!Number.isFinite(strength)) return 0;
  return POP_SIZE[Math.min(3, Math.max(0, Math.floor(strength)))] ?? 0;
}
