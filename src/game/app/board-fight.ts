import { bandOf, type Move } from '../../core';
import { enableDemoPowerPoints } from './board-demo-points';
import type { BoardLineEvent } from './board-lines';
import { parseBoardRun, playMove, serializeBoardRun, type BoardRun } from './board-run';
import { keepBoardRun } from './board-save';
import type { TourStorage } from './tour-store';

/** Plays a move (a contest with the fight result), saves the run (or forgets a finished one) and returns the event for the announcer: `win` when the run ended. */
export function finishFight(run: BoardRun, move: Move, attackerWins: boolean, storage?: TourStorage): BoardLineEvent {
  const mover = run.state.pieces.find((p) => p.id === move.pieceId);
  const target = move.targetId === -1 ? undefined : run.state.pieces.find((p) => p.id === move.targetId);
  const band = bandOf(move.x, move.y);
  playMove(run, move, attackerWins);
  keepBoardRun(run, storage);
  const { winner, endedBy } = run.state;
  if (endedBy !== null && winner !== -1) return { kind: 'win', endedBy, winner };
  if (endedBy === 'cap' && winner === -1) return { kind: 'tie' };
  if (target && mover) return { kind: 'contest', attacker: mover.hero.id, defender: target.hero.id, band };
  return { kind: 'step', hero: mover?.hero.id ?? '', band };
}

/** At the knockout: saves the run as the result will leave it, played on a copy, so a page left before the result keeps the fight. */
export function keepDecided(run: BoardRun, move: Move, attackerWins: boolean, storage?: TourStorage): void {
  const copy = parseBoardRun(serializeBoardRun(run));
  if (!copy) return;
  // The text of a save has no power point hook: without it the copy refuses a move made with extra reach and skips the next side's heals.
  if (run.state.turnStart) enableDemoPowerPoints(copy);
  playMove(copy, move, attackerWins);
  keepBoardRun(copy, storage);
}
