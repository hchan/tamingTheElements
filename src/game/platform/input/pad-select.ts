/** Pure gamepad slot selection shared by the match and the picker (no Phaser, no DOM). */

import { handIndex, handMoves, type PadSnapshot } from './pad-hand';

export type { PadSnapshot };

/** Player 1's pad out of `navigator.getGamepads()` (which may hold nulls): see `nthPad`. */
export function firstPad(pads: ArrayLike<PadSnapshot | null> | null | undefined): PadSnapshot | null {
  return nthPad(pads, 0);
}

/**
 * The `n`th (0-based) connected pad, the one in Player 1's hand (`pad-hand.ts`) counted first: Player 1's is number 0, Player 2's
 * number 1 (local two-player).
 */
export function nthPad(pads: ArrayLike<PadSnapshot | null> | null | undefined, n: number): PadSnapshot | null {
  const live = connected(pads);
  const at = live.findIndex((p) => p.index !== undefined && p.index === handIndex());
  if (at > 0) live.unshift(...live.splice(at, 1));
  return live[n] ?? null;
}

/** The first connected pad as the browser lists them, whoever's hand it is in. */
export function listedPad(pads: ArrayLike<PadSnapshot | null> | null | undefined): PadSnapshot | null {
  return connected(pads)[0] ?? null;
}

/**
 * The pad each side of one fight or picker holds, by side number. Sides that share it never take each other's pad. `beside`:
 * the indices connected beside it since it was last read, kept here so the next fight's reader (Rematch, Restart) knows them.
 */
export type PadSeats = Map<number, { readonly index: number; readonly id: string | undefined; readonly beside?: ReadonlySet<number | undefined> }>;

function connected(pads: ArrayLike<PadSnapshot | null> | null | undefined): PadSnapshot[] {
  return Array.from(pads ?? []).filter((p): p is PadSnapshot => p !== null && p.connected !== false);
}

/**
 * A side's pad that stays pinned to the `Gamepad.index` it first resolved to. Until a pad is assigned it
 * picks pad number `n` of `nthPad`; once pinned, a missing pad gives null (no ordinal shift when another unplugs) until
 * a pad appears at an index that was not connected beside it: that is the same player coming back, and the side moves
 * to it. A pad already connected beside the lost one, or held by another side of `seats`, is never taken. When two
 * sides have lost their pads, a newcomer goes to the side whose pad `id` it has, else to the first side asking, also
 * when it comes back on the number the other side's pad had.
 * When Player 1 takes up another pad (only where one person plays), side 0 moves to it and the seats are dealt again.
 */
export function createPinnedPad(n: number, seats: PadSeats = new Map()): (pads: ArrayLike<PadSnapshot | null> | null | undefined) => PadSnapshot | null {
  let seenMoves = handMoves();
  const others = (): PadSeats => new Map([...seats].filter(([side]) => side !== n));
  // A seat whose number now carries this side's model, not its own, holds nothing there.
  const held = (p: PadSnapshot): boolean => {
    const mine = seats.get(n);
    return [...others().values()].some((s) => s.index === p.index && !(mine !== undefined && p.id === mine.id && s.id !== p.id));
  };
  const take = (p: PadSnapshot, live: readonly PadSnapshot[]): PadSnapshot => {
    if (typeof p.index === 'number') {
      seats.set(n, { index: p.index, id: p.id, beside: new Set(live.map((q) => q.index)) });
    }
    return p;
  };
  return (pads) => {
    if (n === 0 && seenMoves !== handMoves()) {
      seenMoves = handMoves();
      seats.clear();
    }
    const live = connected(pads);
    const mine = seats.get(n);
    if (mine === undefined) {
      const nth = nthPad(pads, n);
      const p = nth && held(nth) ? (live.find((q) => !held(q)) ?? null) : nth;
      return p ? take(p, live) : null;
    }
    const own = pads?.[mine.index];
    // A browser gives a returning pad the lowest free number, which may be the one another player's pad had.
    const another = (p: PadSnapshot): boolean =>
      p.id !== mine.id && [...others().values()].some((s) => s.id === p.id && (s.index === p.index || !live.some((q) => q.index === s.index)));
    if (own && own.connected !== false && own.index === mine.index && !another(own)) return take(own, live);
    // An index that emptied meanwhile is free for the returning pad too.
    const beside = new Set(live.map((q) => q.index).filter((i) => mine.beside?.has(i)));
    seats.set(n, { ...mine, beside });
    const alsoLost = [...others().values()].filter((s) => !live.some((q) => q.index === s.index));
    const theirs = (p: PadSnapshot): boolean => p.id !== mine.id && alsoLost.some((s) => s.id === p.id);
    const back = live.find((p) => typeof p.index === 'number' && !beside.has(p.index) && !held(p) && !theirs(p));
    return back ? take(back, live) : null;
  };
}
