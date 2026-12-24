import { enablePowerPoints, powerPointsFor, type BoardState } from '../../core';
import type { DrawPoint } from './board-draw';
import type { BoardRun } from './board-run';

/** Board demo (`?ff=boardDemo`): turns the power point perks on for the run's board and returns the seeded points for the draw list and held readout. */
export function enableDemoPowerPoints(run: BoardRun): readonly DrawPoint[] {
  const points = powerPointsFor(run.seed);
  enablePowerPoints(run.state, points);
  // A resumed game is mid-turn and the save has no reach bonus. Work it out on a copy: the turn's heals are already saved.
  const copy: BoardState = { ...run.state, pieces: run.state.pieces.map((p) => ({ ...p })) };
  enablePowerPoints(copy, points);
  run.state.reachBonus = [0, 0];
  run.state.reachBonus[run.state.turn] = copy.turnStart?.(run.state.turn) ?? 0;
  return points;
}
