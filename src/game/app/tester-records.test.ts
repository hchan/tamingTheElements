import { afterEach, describe, expect, it } from 'vitest';
import { grantReward, loadRewards } from './bonus-stage-store';
import { climbRung, recordClimbRung } from '../platform/climb-record';
import { dailyBest, recordDailyResult } from '../platform/daily-challenge-record';
import { memoryStore } from '../platform/memory-store-kit';
import { recordSurvivalWins, survivalBest } from '../platform/survival-best';
import { tester } from '../platform/tester/session';

const DAY = '2026-12-30';
type Real = ReturnType<typeof memoryStore>;

/** A tester run shows its own record, and the real store is as it was once tester mode is off. */
function check<T>(write: (s: Real) => void, read: (s: Real) => T, during: T, after: T): void {
  const real = memoryStore();
  tester.enable();
  write(real);
  expect(read(real)).toEqual(during);
  expect([...real.data]).toEqual([]);
  tester.disable();
  expect(read(real)).toEqual(after);
}

describe('browser records in tester mode', () => {
  afterEach(() => { tester.disable(); });

  it('keeps a cheated Survival best out of the browser', () => {
    check((s) => { recordSurvivalWins(7, s); }, (s) => survivalBest(s), 7, 0);
  });

  it('keeps a cheated Daily Challenge best out of the browser', () => {
    const won = { won: true, timeSec: 3 };
    check((s) => { recordDailyResult(DAY, won, s); }, (s) => dailyBest(DAY, s), won, undefined);
  });

  it('keeps a cheated Ladder rung out of the browser', () => {
    check((s) => { recordClimbRung('2026-S4', 9, s); }, (s) => climbRung('2026-S4', s), 9, 1);
  });

  it('keeps a cheated Bonus Stage medal out of the browser', () => {
    check((s) => { grantReward(s, 'gold', '1:3'); }, (s) => loadRewards(s).gold, 1, 0);
  });

  it('writes the browser store with "Keep cheat progress" on', () => {
    const real = memoryStore();
    tester.enable();
    tester.setOption('keepProgress', true);
    recordSurvivalWins(4, real);
    tester.disable();
    expect(survivalBest(real)).toBe(4);
  });
});
