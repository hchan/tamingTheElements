/** Pure gamepad slot selection shared by the match and the picker (no Phaser, no DOM). */

/** The part of the Gamepad API the mapping needs (`navigator.getGamepads()` entries satisfy it). */
export interface PadSnapshot {
  readonly connected?: boolean;
  /** `Gamepad.index`: stable while the pad stays plugged in, unlike its position among connected pads. */
  readonly index?: number;
  /** `Gamepad.id`: the model, not the unit. */
  readonly id?: string;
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

/** The pad each side of one fight or picker holds, by side number. Sides that share it never take each other's pad. */
export type PadSeats = Map<number, { readonly index: number; readonly id: string | undefined }>;

function connected(pads: ArrayLike<PadSnapshot | null> | null | undefined): PadSnapshot[] {
  return Array.from(pads ?? []).filter((p): p is PadSnapshot => p !== null && p.connected !== false);
}

/**
 * A side's pad that stays pinned to the `Gamepad.index` it first resolved to. Until a pad is assigned it
 * picks the `n`th connected pad; once pinned, a missing pad gives null (no ordinal shift when another unplugs) until
 * a pad appears at an index that was not connected beside it: that is the same player coming back, and the side moves
 * to it. A pad already connected beside the lost one, or held by another side of `seats`, is never taken. When two
 * sides have lost their pads, a newcomer goes to the side whose pad `id` it has, else to the first side asking.
 */
export function createPinnedPad(n: number, seats: PadSeats = new Map()): (pads: ArrayLike<PadSnapshot | null> | null | undefined) => PadSnapshot | null {
  /** Indices connected beside this side's pad since it was last read. */
  let beside = new Set<number | undefined>();
  const others = (): PadSeats => new Map([...seats].filter(([side]) => side !== n));
  const held = (p: PadSnapshot): boolean => [...others().values()].some((s) => s.index === p.index);
  const take = (p: PadSnapshot, live: readonly PadSnapshot[]): PadSnapshot => {
    if (typeof p.index === 'number') {
      seats.set(n, { index: p.index, id: p.id });
      beside = new Set(live.map((q) => q.index));
    }
    return p;
  };
  return (pads) => {
    const live = connected(pads);
    const mine = seats.get(n);
    if (mine === undefined) {
      const nth = nthPad(pads, n);
      const p = nth && held(nth) ? (live.find((q) => !held(q)) ?? null) : nth;
      return p ? take(p, live) : null;
    }
    const own = pads?.[mine.index];
    if (own && own.connected !== false && own.index === mine.index) return take(own, live);
    // An index that emptied meanwhile is free for the returning pad too.
    beside = new Set(live.map((q) => q.index).filter((i) => beside.has(i)));
    const alsoLost = [...others().values()].filter((s) => !live.some((q) => q.index === s.index));
    const theirs = (p: PadSnapshot): boolean => p.id !== mine.id && alsoLost.some((s) => s.id === p.id);
    const back = live.find((p) => typeof p.index === 'number' && !beside.has(p.index) && !held(p) && !theirs(p));
    return back ? take(back, live) : null;
  };
}
