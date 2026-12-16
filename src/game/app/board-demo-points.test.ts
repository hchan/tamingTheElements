import { describe, expect, it } from 'vitest';
import { powerPointsFor } from '../../core';
import { enableDemoPowerPoints } from './board-demo-points';
import { newBoardRun } from './board-run';

describe('board demo power points', () => {
  it('returns the seeded points and turns the perks on for the run board', () => {
    const run = newBoardRun(11);
    expect(run.state.turnStart).toBeUndefined();
    const points = enableDemoPowerPoints(run);
    expect(points).toEqual(powerPointsFor(11));
    expect(points).toHaveLength(6);
    expect(typeof run.state.turnStart).toBe('function');
    expect(run.state.reachBonus).toEqual([0, 0]);
  });

  it('gives the same points for the same seed and different layouts across seeds', () => {
    const same = enableDemoPowerPoints(newBoardRun(5));
    expect(same).toHaveLength(6);
    expect(same).toEqual(powerPointsFor(5));
    const layouts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => JSON.stringify(enableDemoPowerPoints(newBoardRun(s)))));
    expect(layouts.size).toBeGreaterThan(1);
  });
});
