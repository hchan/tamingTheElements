import { BAND_COLORS } from './board-draw';
import type { BoardBand } from '../../core';

/** How long the split flash lasts. */
export const SPLIT_FLASH_MS = 400;
const PEAK_ALPHA = 0.8;
const STATIC_ALPHA = 0.5;
const GAP = 4;
const DEFENDER_COLOR = 0x101820;

export interface SplitFlashRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly color: number;
}

export interface SplitFlashFrame {
  readonly alpha: number;
  /** Attacker half (left) then defender half (right). */
  readonly rects: readonly [SplitFlashRect, SplitFlashRect];
}

/** Pure frame model of the contest split flash: attacker half in the band colour, defender half dark, fading out over `SPLIT_FLASH_MS`. Reduced motion gives one static frame for the same time. Undefined once over (or before it starts). */
export function boardSplitFlash(elapsedMs: number, width: number, height: number, band: BoardBand, reducedMotion: boolean): SplitFlashFrame | undefined {
  if (elapsedMs < 0 || elapsedMs >= SPLIT_FLASH_MS) return undefined;
  const alpha = reducedMotion ? STATIC_ALPHA : PEAK_ALPHA * (1 - elapsedMs / SPLIT_FLASH_MS);
  const half = Math.floor((width - GAP) / 2);
  return {
    alpha,
    rects: [
      { x: 0, y: 0, w: half, h: height, color: BAND_COLORS[band] },
      { x: width - half, y: 0, w: half, h: height, color: DEFENDER_COLOR },
    ],
  };
}
