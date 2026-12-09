import { TICK_MS } from '@core/menu-index';

/** Game ticks per second (from TICK_MS). */
export const TICKS_PER_SEC = 1000 / TICK_MS;

/** Remaining stun as seconds with one decimal, rounded up so a running stun never reads 0.0s ("0.6s"). */
export function stunSecs(ticks: number): string {
  if (!Number.isFinite(ticks)) return '0.0s';
  return `${(Math.ceil((Math.max(0, ticks) * 10) / TICKS_PER_SEC) / 10).toFixed(1)}s`;
}

/** `STUN 0.6s` for a stun still running; the bare word when the time is unknown or spent (render only, no sim input). */
export function stunWord(word: string, ticks: number): string {
  return ticks > 0 ? `${word} ${stunSecs(ticks)}` : word;
}

/** Whole seconds left, rounded up and never below 0. */
export function ceilSecs(ticks: number): number {
  if (!Number.isFinite(ticks)) return 0;
  return Math.max(0, Math.ceil(ticks / TICKS_PER_SEC));
}
