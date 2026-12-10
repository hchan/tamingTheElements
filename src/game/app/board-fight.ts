import { bandOf, type Move } from '../../core';
import type { BoardLineEvent } from './board-lines';
import { playMove, saveBoardRun, type BoardRun } from './board-run';
import type { TourStorage } from './tour-store';

/** Plays a move (a contest with the fight result), saves the run and returns the event for the announcer: `win` when the run ended. */
export function finishFight(run: BoardRun, move: Move, attackerWins: boolean, storage?: TourStorage): BoardLineEvent {
  const mover = run.state.pieces.find((p) => p.id === move.pieceId);
  const target = move.targetId === -1 ? undefined : run.state.pieces.find((p) => p.id === move.targetId);
  const band = bandOf(move.x, move.y);
  playMove(run, move, attackerWins);
  saveBoardRun(storage, run);
  const { winner, endedBy } = run.state;
  if (endedBy !== null && winner !== -1) return { kind: 'win', endedBy, winner };
  if (endedBy === 'cap' && winner === -1) return { kind: 'tie' };
  if (target && mover) return { kind: 'contest', attacker: mover.hero.id, defender: target.hero.id, band };
  return { kind: 'step', hero: mover?.hero.id ?? '', band };
}
