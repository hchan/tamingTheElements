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

  it('a game picked up mid-way keeps the mover reach bonus and is not healed a second time', () => {
    const reachAndHeal = (seed: number) => {
      const layout = powerPointsFor(seed);
      const reach = layout.find((p) => p.element === 'fire' || p.element === 'air');
      const heal = layout.find((p) => p.element === 'water' || p.element === 'earth');
      return reach && heal ? { reach, heal } : undefined;
    };
    let seed = 1;
    while (!reachAndHeal(seed)) seed++;
    const run = newBoardRun(seed);
    const points = reachAndHeal(seed);
    const [a, b] = run.state.pieces.filter((p) => p.side === 1);
    if (!points || !a || !b) throw new Error('layout');
    Object.assign(a, { x: points.reach.x, y: points.reach.y, hp: 10 });
    Object.assign(b, { x: points.heal.x, y: points.heal.y, hp: 10 });
    run.state.turn = 1;
    enableDemoPowerPoints(run);
    expect(run.state.reachBonus).toEqual([0, 1]);
    expect([a.hp, b.hp]).toEqual([10, 10]);
  });

  it('gives the same points for the same seed and different layouts across seeds', () => {
    const same = enableDemoPowerPoints(newBoardRun(5));
    expect(same).toHaveLength(6);
    expect(same).toEqual(powerPointsFor(5));
    const layouts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => JSON.stringify(enableDemoPowerPoints(newBoardRun(s)))));
    expect(layouts.size).toBeGreaterThan(1);
  });
});
