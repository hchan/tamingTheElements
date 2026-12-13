/** Pure gamepad slot selection shared by the match and the picker (no Phaser, no DOM). */

/** The part of the Gamepad API the mapping needs (`navigator.getGamepads()` entries satisfy it). */
export interface PadSnapshot {
  readonly connected?: boolean;
  /** `Gamepad.index`: stable while the pad stays plugged in, unlike its position among connected pads. */
  readonly index?: number;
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

/**
 * A side's pad that stays pinned to the `Gamepad.index` it first resolved to. Until a pad is assigned it
 * picks the `n`th connected pad; once pinned, a missing pad gives null (no ordinal shift when another unplugs).
 */
export function createPinnedPad(n: number): (pads: ArrayLike<PadSnapshot | null> | null | undefined) => PadSnapshot | null {
  let pinned: number | undefined;
  return (pads) => {
    if (pinned !== undefined) {
      const p = pads?.[pinned];
      return p && p.connected !== false && p.index === pinned ? p : null;
    }
    const p = nthPad(pads, n);
    if (p && typeof p.index === 'number') pinned = p.index;
    return p;
  };
}
