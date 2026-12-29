import { enablePowerPoints, legalMoves, pieceAt, type BoardState } from '../../core';
import type { DrawPoint } from './board-draw';

interface ReachSquare {
  readonly x: number;
  readonly y: number;
  /** True when the square holds an opposing piece (a contest). */
  readonly contest: boolean;
}

/** The power point reach a side would get from what it holds now, worked out on a copy so nothing heals. */
function bonusNow(state: BoardState, side: 0 | 1, points: readonly DrawPoint[]): [number, number] {
  const copy: BoardState = { ...state, pieces: state.pieces.map((p) => ({ ...p })) };
  enablePowerPoints(copy, points);
  const bonus: [number, number] = [0, 0];
  bonus[side] = copy.turnStart?.(side) ?? 0;
  return bonus;
}

/**
 * Squares the piece under the cursor could reach, for either side. Read-only; empty for an empty square or an ended run.
 * The side to move has the bonus its turn started with; the other side's next one follows from the `points` it holds now.
 */
export function reachSquares(state: BoardState, x: number, y: number, points?: readonly DrawPoint[]): readonly ReachSquare[] {
  const piece = pieceAt(state, x, y);
  if (!piece) return [];
  const next = points !== undefined && piece.side !== state.turn ? { reachBonus: bonusNow(state, piece.side, points) } : {};
  return legalMoves({ ...state, ...next, turn: piece.side })
    .filter((m) => m.pieceId === piece.id)
    .map((m) => ({ x: m.x, y: m.y, contest: m.targetId !== -1 }));
}
