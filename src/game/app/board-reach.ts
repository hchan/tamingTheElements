import { legalMoves, pieceAt, type BoardState } from '../../core';

export interface ReachSquare {
  readonly x: number;
  readonly y: number;
  /** True when the square holds an opposing piece (a contest). */
  readonly contest: boolean;
}

/** Squares the piece under the cursor could reach, for either side (even the side not to move). Read-only; empty for an empty square or an ended run. */
export function reachSquares(state: BoardState, x: number, y: number): readonly ReachSquare[] {
  const piece = pieceAt(state, x, y);
  if (!piece) return [];
  return legalMoves({ ...state, turn: piece.side })
    .filter((m) => m.pieceId === piece.id)
    .map((m) => ({ x: m.x, y: m.y, contest: m.targetId !== -1 }));
}
