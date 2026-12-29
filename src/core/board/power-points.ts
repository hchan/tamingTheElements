/**
 * Power points on the strategic board (docs/design/archon-board.md "How power points sit on the board", slice H, pure core).
 * Six flagged squares: three mirrored pairs, one pair on each of the rings 1 to 3 (water, air, fire bands), picked from the seed.
 * The mirror is the point reflection through the centre, so both sides see the same layout. `enablePowerPoints` (below) turns the perks on; the Board scene calls it.
 * Randomness only through `seedSfc32`; no Date, Math.random or trig.
 */
import { seedSfc32 } from '../rng/seed';
import { BOARD_SIZE, bandOf, ringOf } from './board';
import type { BoardBand, BoardElement, BoardState, Piece, Side } from './board';

export interface PowerPoint {
  readonly x: number;
  readonly y: number;
  readonly element: BoardElement;
}

export const POWER_POINT_COUNT = 6;
/** Rings that carry a mirrored pair (ring 0 holds the start rows, ring 4 is the Nexus). */
const POINT_RINGS: readonly number[] = [1, 2, 3];
export const HEAL_PERCENT = 10;

export type PowerPointPerk =
  | { readonly kind: 'reach'; readonly bonus: number }
  | { readonly kind: 'heal'; readonly percent: number };

/** Perk per element: never a fight modifier. */
export function perkOf(element: BoardElement): PowerPointPerk {
  switch (element) {
    case 'fire':
    case 'air':
      return { kind: 'reach', bonus: 1 };
    case 'water':
    case 'earth':
      return { kind: 'heal', percent: HEAL_PERCENT };
  }
}

function ringSquares(r: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let y = 0; y < BOARD_SIZE; y++) for (let x = 0; x < BOARD_SIZE; x++) if (ringOf(x, y) === r) out.push([x, y]);
  return out;
}

export function mirrorSquare(x: number, y: number): [number, number] {
  return [BOARD_SIZE - 1 - x, BOARD_SIZE - 1 - y];
}

function elementOf(band: BoardBand): BoardElement {
  if (band === 'void') throw new RangeError('no power point in the void');
  return band;
}

/** Six power points for a seed: 3 mirrored pairs, one pair per ring 1 to 3. Same seed, same layout. */
export function powerPointsFor(seed: number): PowerPoint[] {
  const rng = seedSfc32(seed, 'board-power-points');
  const points: PowerPoint[] = [];
  for (const r of POINT_RINGS) {
    const squares = ringSquares(r);
    const [x, y] = squares[rng.int(squares.length)] as [number, number];
    const [mx, my] = mirrorSquare(x, y);
    const element = elementOf(bandOf(x, y));
    points.push({ x, y, element }, { x: mx, y: my, element });
  }
  return points;
}

export function powerPointAt(points: readonly PowerPoint[], x: number, y: number): PowerPoint | undefined {
  return points.find((p) => p.x === x && p.y === y);
}

/** Points a side holds: squares with one of its living pieces on them. */
export function heldPoints(points: readonly PowerPoint[], pieces: readonly Piece[], side: Side): PowerPoint[] {
  return points.filter((p) => pieces.some((pc) => pc.side === side && pc.hp > 0 && pc.x === p.x && pc.y === p.y));
}

/** Holding all six wins, as an alternative to the Nexus hold. */
export function holdsAllPoints(points: readonly PowerPoint[], pieces: readonly Piece[], side: Side): boolean {
  return points.length === POWER_POINT_COUNT && heldPoints(points, pieces, side).length === POWER_POINT_COUNT;
}

/**
 * Start-of-turn perks for a side (docs/design/archon-board.md "at the start of your turn"). Each held water or earth point heals the
 * living piece on it by HEAL_PERCENT of its max health (integer floor, capped at max, mutates `hp`); each held fire or air point adds
 * +1 reach. Returns the total reach bonus. Pure and integer-only: same input, same result. The board itself is untouched.
 */
export function applyTurnStartPerks(points: readonly PowerPoint[], pieces: readonly Piece[], side: Side): number {
  let reach = 0;
  for (const p of heldPoints(points, pieces, side)) {
    const perk = perkOf(p.element);
    if (perk.kind === 'reach') {
      reach += perk.bonus;
      continue;
    }
    const pc = pieces.find((q) => q.side === side && q.hp > 0 && q.x === p.x && q.y === p.y);
    if (pc) pc.hp = Math.min(pc.hero.maxHealth, pc.hp + Math.floor((pc.hero.maxHealth * perk.percent) / 100));
  }
  return reach;
}

/**
 * Turns the power point perks on for a board (default off: a board without this call behaves as before). From then on every turn change
 * calls `applyTurnStartPerks` for the side that starts its turn: heals in place and sets `reachBonus` for that side. The hook lives on the
 * state so board.ts needs no runtime import of this file (no cycle). Heals apply after the normal start-of-turn heal.
 */
export function enablePowerPoints(s: BoardState, points: readonly PowerPoint[]): void {
  s.turnStart = (side) => applyTurnStartPerks(points, s.pieces, side);
  s.reachBonus = [0, 0];
}
