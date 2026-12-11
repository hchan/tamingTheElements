/** Wraith shimmer (archon-wraith-invisible slice 1): a translucent hero's alpha pulses, and a short flash tells when it ends. Pure, tick-driven. */

/** Ticks per full pulse (50 Hz, one second). */
export const SHIMMER_PERIOD = 50;
export const SHIMMER_MIN = 0.3;
export const SHIMMER_MAX = 0.6;
/** The flat alpha used under reduce motion (the pre-shimmer look). */
export const SHIMMER_STEADY = 0.5;
/** Length of the end-of-fade flash in ticks, and its peak additive strength. */
export const SHIMMER_FLASH_TICKS = 6;
export const SHIMMER_FLASH_PEAK = 0.5;

/** Sprite alpha of a translucent hero at view tick `tick`: a triangle wave between SHIMMER_MIN and SHIMMER_MAX; steady when `reduced`. */
export function shimmerAlpha(tick: number, reduced: boolean): number {
  if (reduced || !Number.isFinite(tick)) return SHIMMER_STEADY;
  const phase = ((tick % SHIMMER_PERIOD) + SHIMMER_PERIOD) % SHIMMER_PERIOD;
  const half = SHIMMER_PERIOD / 2;
  const tri = phase < half ? phase : SHIMMER_PERIOD - phase;
  return SHIMMER_MIN + ((SHIMMER_MAX - SHIMMER_MIN) * tri) / half;
}

/** Alpha of a translucent hero that is revealed (casting or hit-frozen): steady, also under reduce motion. */
const SHIMMER_REVEAL = 0.85;

/** Sprite alpha of a translucent hero: SHIMMER_REVEAL while `revealed`, else the shimmer pulse. */
export function ghostAlpha(tick: number, reduced: boolean, revealed: boolean): number {
  return revealed ? SHIMMER_REVEAL : shimmerAlpha(tick, reduced);
}

/** Additive flash strength `age` ticks after the translucent flag dropped: peak at 0, fading linearly to 0 by SHIMMER_FLASH_TICKS (and 0 for a negative age). */
export function shimmerEndFlash(age: number): number {
  if (!(age >= 0) || age >= SHIMMER_FLASH_TICKS) return 0;
  return SHIMMER_FLASH_PEAK * (1 - age / SHIMMER_FLASH_TICKS);
}
