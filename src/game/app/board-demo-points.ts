import { enablePowerPoints, powerPointsFor } from '../../core';
import type { DrawPoint } from './board-draw';
import type { BoardRun } from './board-run';

/** Board demo (`?ff=boardDemo`): turns the power point perks on for the run's board and returns the seeded points for the draw list and held readout. */
export function enableDemoPowerPoints(run: BoardRun): readonly DrawPoint[] {
  const points = powerPointsFor(run.seed);
  enablePowerPoints(run.state, points);
  return points;
}
