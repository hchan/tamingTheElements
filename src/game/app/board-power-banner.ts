import { heldCounts, type DrawPoint } from './board-draw';
import type { BoardState } from '../../core';
import type { Rect } from './board-layout';

/** How long the banner stays up, and how much of that is the fade-out. */
export const POWER_BANNER_MS = 3000;
export const POWER_BANNER_FADE_MS = 500;
const PEAK_ALPHA = 0.9;
const STATIC_ALPHA = 0.9;
/** The banner needs every one of this many power points held by one side. */
export const POWER_BANNER_POINTS = 6;

export interface PowerBannerFrame {
  readonly rect: Rect;
  readonly alpha: number;
  readonly text: string;
}

/** The side holding all six power points, else undefined (fewer or more points, or a split hold). */
export function powerBannerSide(points: readonly DrawPoint[] | undefined, pieces: BoardState['pieces']): 0 | 1 | undefined {
  if (points === undefined || points.length !== POWER_BANNER_POINTS) return undefined;
  const [a, b] = heldCounts(points, pieces);
  if (a === POWER_BANNER_POINTS) return 0;
  if (b === POWER_BANNER_POINTS) return 1;
  return undefined;
}

export function powerBannerText(side: 0 | 1): string {
  return `${side === 0 ? 'Player one' : 'Player two'} holds every power point`;
}

/** Pure banner frame: a strip across the upper third, fading out over the last `POWER_BANNER_FADE_MS`. Reduced motion keeps it static (no fade) until it ends. Undefined before the start and once over. */
export function powerBannerFrame(elapsedMs: number, side: 0 | 1, width: number, height: number, reducedMotion: boolean): PowerBannerFrame | undefined {
  if (elapsedMs < 0 || elapsedMs >= POWER_BANNER_MS) return undefined;
  const fadeStart = POWER_BANNER_MS - POWER_BANNER_FADE_MS;
  const alpha = reducedMotion || elapsedMs < fadeStart ? (reducedMotion ? STATIC_ALPHA : PEAK_ALPHA) : PEAK_ALPHA * (POWER_BANNER_MS - elapsedMs) / POWER_BANNER_FADE_MS;
  const h = Math.floor(height / 8);
  return { rect: { x: 0, y: Math.floor(height / 3), w: width, h }, alpha, text: powerBannerText(side) };
}
