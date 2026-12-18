import { describe, expect, it } from 'vitest';
import { duelLine, duelSummary } from '../../tools/sim/ai-duel-summary';

const base = { aiLevel: 2, teamSize: 3 as const };

describe('ai-duel summary: rounding and wiring', () => {
  it('avgSeconds rounds to nearest (down below .5, up at .5 and above)', () => {
    // 50 ticks per second: 124 / 50 = 2.48 -> 2, 125 / 50 = 2.5 -> 3, 126 / 50 = 2.52 -> 3
    expect(duelSummary({ ...base, newWins: 1, oldWins: 0, draws: 0, ticks: 124, n: 1 }).avgSeconds).toBe(2);
    expect(duelSummary({ ...base, newWins: 1, oldWins: 0, draws: 0, ticks: 125, n: 1 }).avgSeconds).toBe(3);
    expect(duelSummary({ ...base, newWins: 1, oldWins: 0, draws: 0, ticks: 126, n: 1 }).avgSeconds).toBe(3);
  });
  it('avgSeconds divides by the match count', () => {
    expect(duelSummary({ ...base, newWins: 1, oldWins: 1, draws: 0, ticks: 1000, n: 4 }).avgSeconds).toBe(5);
  });
  it('carries teamSize, aiLevel and the three counts through unswapped', () => {
    const out = duelSummary({ ...base, newWins: 7, oldWins: 2, draws: 5, ticks: 100, n: 14 });
    expect([out.aiLevel, out.teamSize, out.matches, out.newWins, out.oldWins, out.draws]).toEqual([2, 3, 14, 7, 2, 5]);
  });
  it('win rate ignores draws and is exact at half-way values', () => {
    expect(duelSummary({ ...base, newWins: 1, oldWins: 7, draws: 9, ticks: 100, n: 17 }).newWinRate).toBe(12.5);
    expect(duelSummary({ ...base, newWins: 2, oldWins: 1, draws: 0, ticks: 100, n: 3 }).newWinRate).toBe(66.7);
    expect(duelSummary({ ...base, newWins: 5, oldWins: 0, draws: 0, ticks: 100, n: 5 }).newWinRate).toBe(100);
  });
  it('text line shows level, wins, draws, matches, rate and seconds in order', () => {
    const out = duelSummary({ ...base, newWins: 7, oldWins: 2, draws: 5, ticks: 14 * 50 * 9, n: 14 });
    expect(duelLine(out, false)).toBe('new AI vs old AI (level 2): 7-2 (draws 5) of 14; new win rate of decided 77.8%; avg 9s');
  });
});
