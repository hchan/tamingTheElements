/** Pure gamepad slot selection shared by the match and the picker (no Phaser, no DOM). */

/** The part of the Gamepad API the mapping needs (`navigator.getGamepads()` entries satisfy it). */
export interface PadSnapshot {
  readonly connected?: boolean;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value?: number }[];
}

/** First connected pad of `navigator.getGamepads()` (which may hold nulls), or null. */
export function firstPad(pads: ArrayLike<PadSnapshot | null> | null | undefined): PadSnapshot | null {
  if (!pads) return null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected !== false) return p;
  }
  return null;
}

/** The `n`th (0-based) connected pad: Player 1 is the first, Player 2 the second (local two-player). */
export function nthPad(pads: ArrayLike<PadSnapshot | null> | null | undefined, n: number): PadSnapshot | null {
  let seen = 0;
  for (let i = 0; pads && i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected !== false && seen++ === n) return p;
  }
  return null;
}
