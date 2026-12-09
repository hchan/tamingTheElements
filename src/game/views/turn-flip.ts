import { SLOTS } from './pose-layer-types';

/** Length of the turn-around card flip, ms. */
export const TURN_FLIP_MS = 90;
/** Narrowest X scale, reached halfway through the flip. */
export const TURN_FLIP_MIN = 0.2;

/** X scale of a flip that started `ageMs` ago: 1 down to TURN_FLIP_MIN at the middle and back; exactly 1 once finished. */
export function turnFlipScale(ageMs: number): number {
  if (!Number.isFinite(ageMs) || ageMs <= 0 || ageMs >= TURN_FLIP_MS) return 1;
  const half = TURN_FLIP_MS / 2;
  const k = ageMs < half ? ageMs / half : (TURN_FLIP_MS - ageMs) / half;
  return 1 - (1 - TURN_FLIP_MIN) * k;
}

/**
 * View-only card flip when a hero's drawn mirror state changes (per character index). Only the draw scale is
 * affected; hit boxes live in the sim and never read it. A new flip mid-flip restarts from the start.
 */
export class TurnFlip {
  private readonly last = new Int8Array(SLOTS).fill(-1);
  private readonly at = new Float64Array(SLOTS).fill(-1e9);

  /** Record this frame's mirror state and return the X scale multiplier (always 1 under reduced motion). */
  scale(i: number, flipped: boolean, nowMs: number, reduced: boolean): number {
    const f = flipped ? 1 : 0;
    const prev = this.last[i] ?? -1;
    this.last[i] = f;
    if (reduced) {
      this.at[i] = -1e9;
      return 1;
    }
    if (prev !== -1 && prev !== f) this.at[i] = nowMs;
    return turnFlipScale(nowMs - (this.at[i] ?? -1e9));
  }

  /** Forget a slot (new round or teleport), so the first frame never flips. */
  reset(i: number): void {
    this.last[i] = -1;
    this.at[i] = -1e9;
  }
}
