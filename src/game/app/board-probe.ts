import { inBounds, legalMoves, pieceAt, type Move } from '../../core';
import { fightFor, type BoardRun, type FightRequest } from './board-run';

/** A contest for the test-build hook: the move and the fight it starts. */
export interface ProbeContest {
  readonly move: Move;
  readonly fight: FightRequest;
}

/**
 * Finds a contest for the side to move (test builds only; ideas/brainstorm/archon-board-contest-test-hook.md). When none is
 * legal yet, the first piece to move is put on an empty square next to an enemy, which makes one legal.
 */
export function probeContest(run: BoardRun): ProbeContest | undefined {
  const pick = (): Move | undefined => legalMoves(run.state).find((m) => m.targetId !== -1);
  let move = pick();
  if (move === undefined) {
    const s = run.state;
    const enemy = s.pieces.find((p) => p.side !== s.turn);
    const mover = s.pieces.find((p) => p.side === s.turn);
    if (enemy === undefined || mover === undefined) return undefined;
    for (let dx = -1; dx <= 1 && move === undefined; dx++) {
      for (let dy = -1; dy <= 1 && move === undefined; dy++) {
        const x = enemy.x + dx;
        const y = enemy.y + dy;
        if ((dx === 0 && dy === 0) || !inBounds(x, y) || pieceAt(s, x, y) !== undefined) continue;
        mover.x = x;
        mover.y = y;
        move = pick();
      }
    }
  }
  if (move === undefined) return undefined;
  const fight = fightFor(run, move);
  return fight === undefined ? undefined : { move, fight };
}
