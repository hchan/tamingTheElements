/** The long sim-tool runs the repo tests read, each a plain function for `nativeRun`. Each repeats itself in one process. */
import { emptyMoves, measure } from '../../tools/sim/ability-usage';
import { funReport } from '../../tools/sim/fun-report';
import { RACES } from '../../tools/sim/run-match';

/** The Arcade round robin with the move counts, then the same usage run again without them. */
export function usageRuns() {
  const moves = emptyMoves();
  const usage = measure('arcade', 1, 1, 3, RACES, moves);
  return { usage, moves, again: measure('arcade', 1, 1, 3) };
}

/** The fun report for one option set, made twice. */
export function funRuns(o: Parameters<typeof funReport>[0]) {
  return { first: funReport(o), second: funReport(o) };
}
