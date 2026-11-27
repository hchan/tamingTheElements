/**
 * Pure placement maths for the Arcade call-outs (ROOTED, CHARGE!, PARRY ...) so they stay clear of the white damage pops.
 * No allocation (the only import is the pure `hud/avoid-rects` solver): `defence-view` calls these every frame. Call-outs are boxes centred on `cx` whose bottom edge
 * is `bottom` (the label's origin is bottom-centre), `halfW` wide each side and `h` tall; pops are world-px rects. The name
 * starts with `defence-` so the build keeps it in the `defence-view` chunk (vite.config.ts), out of Classic.
 */

import { drop, lift, overlap, overlapsAny as overlapsAnyN, slide } from '../hud/avoid-rects';

/** A rectangle in px; structurally the same as the HUD's `HudRect`. */
export interface Box { x: number; y: number; w: number; h: number }

/** True when the call-out (grown by `gap` on every side) touches the rect. Exactly `gap` apart is not an overlap. */
export const calloutOverlaps: (cx: number, bottom: number, halfW: number, h: number, r: Box, gap: number) => boolean = overlap;

export function overlapsAny(cx: number, bottom: number, halfW: number, h: number, rects: readonly Box[], gap: number): boolean {
  return overlapsAnyN(cx, bottom, halfW, h, rects, rects.length, gap);
}

/** Lifts `bottom` until the call-out clears every rect (see `lift` in `hud/avoid-rects`, the shared solver). */
export function clearAbove(cx: number, bottom: number, halfW: number, h: number, rects: readonly Box[], gap: number): number {
  return lift(cx, bottom, halfW, h, rects, rects.length, gap);
}

/** The x nearest `cx` beside every rect (see `slide` in `hud/avoid-rects`); returns `cx` when nothing fits. */
export function slideClear(
  cx: number, bottom: number, halfW: number, h: number, rects: readonly Box[], gap: number,
  xLo: number, xHi: number, maxSlide: number, centre: number, anchorX: number,
): number {
  return slide(cx, bottom, halfW, h, rects, rects.length, gap, xLo, xHi, maxSlide, centre, anchorX);
}

/**
 * Time constant (ms) of the call-out ease: `shown` closes 1 - e^(-dt/35) of the gap each frame, so about 95% of a lift is done in
 * about 105 ms (an estimate by design, not a measured number). `exp` is fine here: the view is outside `src/core`.
 */
export const EASE_TAU_MS = 35;

/**
 * One frame of the ease from `shown` to `target` over `dtMs`: never overshoots, never moves away from the target, and snaps when
 * `snap` is set or the gap is under half a pixel. The same result at any frame rate for a given total time.
 */
export function easeTo(shown: number, target: number, dtMs: number, snap: boolean): number {
  const d = target - shown;
  if (snap || Math.abs(d) < 0.5) return target;
  return shown + d * (1 - Math.exp(-Math.max(0, dtMs) / EASE_TAU_MS));
}

/** A lift (px, up is positive): rises ease, anything else (a reset, a drop) is instant. `reduced` or a first frame snaps. */
export function easeUp(shown: number, target: number, dtMs: number, reduced: boolean): number {
  return target <= shown ? target : easeTo(shown, target, dtMs, reduced);
}

/** Moves `bottom` down under the rects it overlaps, never lower than `maxBottom` (see `drop` in `hud/avoid-rects`). */
export function dropBelow(cx: number, bottom: number, halfW: number, h: number, rects: readonly Box[], gap: number, maxBottom: number): number {
  return drop(cx, bottom, halfW, h, rects, rects.length, gap, maxBottom);
}
