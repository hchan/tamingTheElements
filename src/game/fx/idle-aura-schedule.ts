import { hash01 } from './grim-fx';

/** Idle aura schedule and governor (split out of idle-aura.ts, move-only): the air strike timing, its flash limiter and the fx tier. */

/** Air strike schedule: one strike every 40..80 ticks per hero (0.8-1.6 s), 3..5 ticks long, at least 17 ticks apart. */
export const STRIKE_MIN_GAP_TICKS = 17;
export const STRIKE_GLOBAL_MAX = 3;
export const STRIKE_GLOBAL_WINDOW_TICKS = 50;
export function strikePeriod(salt: number): number {
  return 40 + Math.floor(hash01(0, salt + 101) * 41);
}
/** Ticks since the scheduled strike of this hero began (0 on its first tick), or -1 when none is on. */
export function strikeAge(salt: number, tick: number): number {
  if (tick < 0) return -1;
  const p = strikePeriod(salt);
  const n = Math.floor(tick / p);
  const startTick = n * p + Math.floor(hash01(n, salt + 102) * (p - 16));
  const dur = 3 + Math.floor(hash01(n, salt + 103) * 3);
  const age = tick - startTick;
  return age >= 0 && age < dur ? age : -1;
}

/**
 * Flash limiter for idle strikes (WCAG 2.3.1): per hero at least 17 ticks apart, and across all heroes at most 3 starts in
 * any 50 ticks (one second). Ask once, on the tick `strikeAge` is 0; a refused strike simply does not happen.
 */
export class StrikeBudget {
  private readonly last = new Int32Array(8).fill(-1_000_000);
  private readonly ring = new Int32Array(STRIKE_GLOBAL_MAX).fill(-1_000_000);
  private head = 0;
  private prev = 0;

  allow(slot: number, tick: number): boolean {
    if (tick < this.prev) this.clear();
    this.prev = tick;
    const s = slot & 7;
    if (tick - (this.last[s] ?? 0) < STRIKE_MIN_GAP_TICKS) return false;
    if (tick - (this.ring[this.head] ?? 0) < STRIKE_GLOBAL_WINDOW_TICKS) return false;
    this.last[s] = tick;
    this.ring[this.head] = tick;
    this.head = (this.head + 1) % STRIKE_GLOBAL_MAX;
    return true;
  }

  clear(): void {
    this.last.fill(-1_000_000);
    this.ring.fill(-1_000_000);
    this.head = 0;
    this.prev = 0;
  }
}

export type IdleTier = 'full' | 'phone' | 'min';
const TIER_ORDER: readonly IdleTier[] = ['full', 'phone', 'min'];
/** The slowest frame delta (ms, smoothed over about 2 s) the governor accepts before it steps a tier down. */
export const GOVERNOR_SLOW_MS = 24;
/**
 * The fx tier: phone for a coarse pointer or 4 or fewer cores (`cores` 0 is unknown), then the governor: when the smoothed
 * frame delta is over 24 ms it steps one tier down. Never steps back up (`current` is the tier in use this match). Call it
 * once per sustained 2 s window, not every frame.
 */
export function fxTier(coarse: boolean, cores: number, avgDeltaMs: number, current?: IdleTier): IdleTier {
  let idx = coarse || (cores > 0 && cores <= 4) ? 1 : 0;
  if (current) idx = Math.max(idx, TIER_ORDER.indexOf(current));
  if (avgDeltaMs > GOVERNOR_SLOW_MS) idx = Math.min(TIER_ORDER.length - 1, idx + 1);
  return TIER_ORDER[idx] ?? 'min';
}
