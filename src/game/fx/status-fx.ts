/**
 * Status animation model shared by the hero view (status-fx-view.ts) and the HUD chips (Hud.ts): one look per StatusId (muted
 * colour plus a non-colour icon shape), the apply / expiry / low-time timing curves and a tracker that notices a status being
 * applied or ending. Pure (no Phaser), tick-based so it holds while paused. Reduced motion keeps every cue but drops the motion:
 * the apply burst and expiry fade become short static fades.
 *
 * Not statuses in the sim: Fire Heal (an action-bar pop); the root has its own rope view.
 */
import { clamp01 } from '../views/pose-math';
import { TAU } from './tau';

export interface StatusLook {
  readonly label: string;
  readonly hostile: boolean;
  /** Muted 0xRRGGBB, graded like the baked sprites. */
  readonly color: number;
  /** Unit-square polyline (x,y pairs in -1..1) drawn as the icon: the shape codes the status without colour. */
  readonly icon: readonly number[];
  /** Closed outline (true) or open stroke. */
  readonly closed: boolean;
}

const hex = (n: number, r = 1): number[] => {
  const o: number[] = [];
  for (let i = 0; i < n; i++) o.push(Math.cos((i / n) * TAU - Math.PI / 2) * r, Math.sin((i / n) * TAU - Math.PI / 2) * r);
  return o;
};

/** Keyed by StatusId (adrenaline 1 .. superSlow 9, thorns 16 .. mending 20, bleed 21, static 22). Distinct silhouettes: bolt, flame, plate, veil ring, spokes, weight, streaks, shield, waves. */
export const STATUS_LOOKS: Readonly<Record<number, StatusLook>> = {
  1: { label: 'RUSH', hostile: false, color: 0x9a8a52, closed: false, icon: [-0.3, -1, 0.5, -0.1, -0.1, 0.05, 0.4, 1] },
  2: { label: 'FIRE', hostile: false, color: 0xa4573a, closed: true, icon: [0, -1, 0.55, -0.1, 0.4, 0.7, 0, 1, -0.4, 0.7, -0.55, -0.1] },
  3: { label: 'ROCK', hostile: false, color: 0x8a7a5e, closed: true, icon: [0, -1, 0.9, -0.3, 0.6, 0.9, -0.6, 0.9, -0.9, -0.3] },
  4: { label: 'VEIL', hostile: false, color: 0x7e8c94, closed: true, icon: hex(8, 0.9) },
  5: { label: 'FREEZE', hostile: true, color: 0x7f9aa6, closed: false, icon: [0, -1, 0, 1, -0.87, -0.5, 0.87, 0.5, -0.87, 0.5, 0.87, -0.5] },
  6: { label: 'SLOW', hostile: true, color: 0x6f8296, closed: false, icon: [-0.8, -0.7, 0, 0, 0.8, -0.7, -0.8, 0.1, 0, 0.8, 0.8, 0.1] },
  7: { label: 'FAST', hostile: false, color: 0x8f9a6a, closed: false, icon: [-0.9, -0.8, -0.1, 0, -0.9, 0.8, 0, -0.8, 0.8, 0, 0, 0.8] },
  8: { label: 'GUARD', hostile: false, color: 0x86806a, closed: true, icon: [-0.8, -0.8, 0.8, -0.8, 0.8, 0.1, 0, 1, -0.8, 0.1] },
  9: { label: 'TIDE', hostile: true, color: 0x5f7f86, closed: false, icon: [-1, -0.2, -0.5, -0.7, 0, -0.2, 0.5, -0.7, 1, -0.2, -1, 0.6, -0.5, 0.1, 0, 0.6, 0.5, 0.1, 1, 0.6] },
  // Roster and over-time statuses (renderer-only slice of the CC audit, gaps 5-7). Hostile: wound, burning, venom.
  16: { label: 'THORN', hostile: false, color: 0x7a7a55, closed: true, icon: [0, -1, 0.3, -0.3, 1, 0, 0.3, 0.3, 0, 1, -0.3, 0.3, -1, 0, -0.3, -0.3] },
  17: { label: 'WOUND', hostile: true, color: 0x8c4a46, closed: false, icon: [-0.8, -0.9, 0.8, 0.9, -0.2, -0.9, 0.9, 0.5, 0.5, 0.5, 0.5, 1] },
  18: { label: 'BURN', hostile: true, color: 0xb0643a, closed: true, icon: [0, -1, 0.3, -0.4, 0.7, -0.6, 0.6, 0.4, 0, 1, -0.6, 0.4, -0.7, -0.6, -0.3, -0.4] },
  19: { label: 'VENOM', hostile: true, color: 0x6f8a4a, closed: true, icon: [0, -1, 0.6, 0, 0.5, 0.7, 0, 1, -0.5, 0.7, -0.6, 0] },
  21: { label: 'BLEED', hostile: true, color: 0x7a3a36, closed: false, icon: [0, -1, 0.5, -0.1, 0.55, 0.5, 0, 1, -0.55, 0.5, -0.5, -0.1, 0, -1, 0, 0.2] },
  22: { label: 'SHOCK', hostile: true, color: 0x8a96a0, closed: false, icon: [-0.8, 0, 0.8, 0, 0, -0.8, 0, 0.8, -0.55, -0.55, 0.55, 0.55, -0.55, 0.55, 0.55, -0.55] },
  20: { label: 'MEND', hostile: false, color: 0x7a9a78, closed: false, icon: [0, -0.9, 0, 0.9, -0.9, 0, 0.9, 0, -0.5, -0.5, 0.5, 0.5] },
};
/** Hidden Ember prime (kindled, 15): drawn on the caster only, never a chip or a sound, so it is not in STATUS_LOOKS. */
export const KINDLED_LOOK: StatusLook = { label: 'PRIME', hostile: false, color: 0xb0703a, closed: false, icon: [0, -1, 0, 1] };
/** Hidden CC ward (ccWard, 14: diminishing returns, then immunity): a pale seal ring at the feet, never a chip or a sound, so it is not in STATUS_LOOKS. */
export const WARD_LOOK: StatusLook = { label: 'WARD', hostile: false, color: 0x9aa4a8, closed: true, icon: hex(6, 0.9) };
/** Root (Snag) icon, used by the HUD chip. */
export const ROOT_ICON: readonly number[] = [-0.9, -0.5, 0.9, 0.5, 0.9, -0.5, -0.9, 0.5];

export type StatusCueKind = 'cast' | 'hit' | 'cleanse' | 'click';
export type StatusCueElement = 'water' | 'fire' | 'air' | 'earth';

/** Element voice per StatusId (rush/veil/fast air, fire fire, rock/guard/slow earth, freeze/tide water). */
const CUE_ELEMENT: Readonly<Record<number, StatusCueElement>> = { 1: 'air', 2: 'fire', 3: 'earth', 4: 'air', 5: 'water', 6: 'earth', 7: 'air', 8: 'earth', 9: 'water', 16: 'earth', 17: 'air', 18: 'fire', 19: 'earth', 20: 'water', 21: 'earth', 22: 'air' };

/** Existing playSfx voice for a status starting or ending: buffs cast and fade with a click; debuffs hit and end with a cleanse. */
export function statusCue(status: number, phase: 'apply' | 'expire'): { kind: StatusCueKind; element: StatusCueElement } | undefined {
  const look = STATUS_LOOKS[status];
  const element = CUE_ELEMENT[status];
  if (!look || !element) return undefined;
  const kind: StatusCueKind = phase === 'apply' ? (look.hostile ? 'hit' : 'cast') : look.hostile ? 'cleanse' : 'click';
  return { kind, element };
}

/** Rate limit for status cues: the same voice at most once per `gap` ticks, and at most `max` cues per `window` ticks overall. */
export class CueLimiter {
  private last = new Map<string, number>();
  private recent: number[] = [];
  constructor(private readonly gap = 8, private readonly max = 3, private readonly window = 25) {}

  allow(now: number, key: string): boolean {
    this.recent = this.recent.filter((t) => now - t < this.window && now >= t);
    const prev = this.last.get(key);
    if (prev !== undefined && now >= prev && now - prev < this.gap) return false;
    if (this.recent.length >= this.max) return false;
    this.last.set(key, now);
    this.recent.push(now);
    return true;
  }

  clear(): void {
    this.last.clear();
    this.recent = [];
  }
}

export const BURST_TICKS = 16;
const EXPIRE_TICKS = 20;
/** The last stretch of a status blinks (1 s at 50 Hz). */
const LOW_TICKS = 50;
const REDUCED_BURST_TICKS = 10;

export interface Burst {
  /** 0..1 ring expansion. */
  readonly t: number;
  readonly alpha: number;
}

/** Apply burst at `age` ticks since applied, or undefined once over. Reduced motion: no expansion, a short fade. */
export function burstLook(age: number, reduced: boolean): Burst | undefined {
  const len = reduced ? REDUCED_BURST_TICKS : BURST_TICKS;
  if (age < 0 || age >= len) return undefined;
  const u = age / len;
  return { t: reduced ? 0.6 : 1 - (1 - u) * (1 - u), alpha: reduced ? 0.7 * (1 - u) : 0.9 * (1 - u) };
}

/** Expiry fade: alpha 0..1 at `age` ticks since it ended; undefined once gone. */
export function expireLook(age: number, reduced: boolean): { alpha: number; rise: number } | undefined {
  const len = reduced ? REDUCED_BURST_TICKS : EXPIRE_TICKS;
  if (age < 0 || age >= len) return undefined;
  const u = age / len;
  return { alpha: 0.8 * (1 - u), rise: reduced ? 0 : u };
}

/** Loop alpha for an aura: ramps in over 10 ticks, blinks in the last second (steady dimmer pulse under reduced motion). */
export function loopAlpha(age: number, remaining: number, reduced: boolean): number {
  let a = clamp01(age / 10);
  if (remaining < LOW_TICKS) a *= reduced ? 0.55 : 0.55 + 0.45 * (Math.sin(remaining * 0.5) * 0.5 + 0.5);
  return Math.max(0, a);
}

/** Fraction of the timer ring still full (1 at apply, 0 at expiry). */
export function ringFraction(now: number, start: number, expire: number): number {
  const span = expire - start;
  if (span <= 0) return 0;
  return clamp01((expire - now) / span);
}

/** HUD chip scale: a short pop on apply (1.25 -> 1), none under reduced motion. */
export function chipPop(age: number, reduced: boolean): number {
  if (reduced || age < 0 || age >= 10) return 1;
  return 1 + 0.25 * (1 - age / 10) * (1 - age / 10);
}

/** HUD chip flash 0..1: bright at apply and at expiry, fading over 12 ticks (a shorter, dimmer flash under reduced motion). */
export function chipFlash(age: number, reduced: boolean): number {
  const len = reduced ? 6 : 12;
  if (age < 0 || age >= len) return 0;
  return (reduced ? 0.5 : 0.8) * (1 - age / len);
}

/** Blink on/off for the low-time chip (steady under reduced motion). */
export function chipBlink(remaining: number, reduced: boolean): boolean {
  return remaining >= LOW_TICKS || reduced || Math.floor(remaining / 6) % 2 === 0;
}

export interface Tracked<T> {
  readonly key: string;
  readonly payload: T;
  readonly born: number;
  readonly start: number;
  readonly expire: number;
}

export interface Gone<T> {
  readonly key: string;
  readonly payload: T;
  readonly at: number;
}

/**
 * Notices statuses coming and going between frames. The first `update` is "priming": what is already active gets no apply
 * burst (born = -Infinity). A status whose startTick changes (refreshed) counts as applied again. Gone entries live `keep`
 * ticks so the expiry fade can play.
 */
export class StatusTracker<T> {
  private live = new Map<string, Tracked<T>>();
  private primed = false;
  private goneList: Gone<T>[] = [];

  constructor(private readonly keep = EXPIRE_TICKS) {}

  /** Feed the current statuses for this frame; returns the live tracked entries. */
  update(now: number, current: ReadonlyMap<string, { payload: T; start: number; expire: number }>): readonly Tracked<T>[] {
    const next = new Map<string, Tracked<T>>();
    for (const [key, c] of current) {
      const prev = this.live.get(key);
      const born = prev && prev.start === c.start ? prev.born : this.primed ? now : Number.NEGATIVE_INFINITY;
      next.set(key, { key, payload: c.payload, born, start: c.start, expire: c.expire });
    }
    for (const [key, p] of this.live) if (!next.has(key)) this.goneList.push({ key, payload: p.payload, at: now });
    this.goneList = this.goneList.filter((g) => now - g.at < this.keep && now >= g.at);
    this.live = next;
    this.primed = true;
    return [...next.values()];
  }

  /** Statuses that ended within the keep window, with `at` = the tick they were seen gone. */
  gone(): readonly Gone<T>[] {
    return this.goneList;
  }

  /** Drops a hero's statuses (keys `id:status`) without an expiry: it left the fight with them (tag out). */
  forget(id: number): void {
    const own = `${String(id)}:`;
    for (const key of this.live.keys()) if (key.startsWith(own)) this.live.delete(key);
    this.goneList = this.goneList.filter((g) => !g.key.startsWith(own));
  }

  clear(): void {
    this.live.clear();
    this.goneList = [];
    this.primed = false;
  }
}
