import { describe, expect, it } from 'vitest';
import { duelLine, duelSummary } from '../../tools/sim/ai-duel-summary';

const base = { aiLevel: 3, teamSize: 1 as const };

describe('ai-duel summary', () => {
  it('tallies a normal run', () => {
    const out = duelSummary({ ...base, newWins: 6, oldWins: 3, draws: 1, ticks: 10 * 50 * 20, n: 10 });
    expect(out).toEqual({ aiLevel: 3, teamSize: 1, matches: 10, newWins: 6, oldWins: 3, draws: 1, newWinRate: 66.7, avgSeconds: 20 });
  });
  it('all draws gives a 0 rate', () => {
    expect(duelSummary({ ...base, newWins: 0, oldWins: 0, draws: 4, ticks: 400, n: 4 }).newWinRate).toBe(0);
  });
  it('rounds the rate to one decimal', () => {
    expect(duelSummary({ ...base, newWins: 1, oldWins: 2, draws: 0, ticks: 150, n: 3 }).newWinRate).toBe(33.3);
  });
  it('formats json and text lines', () => {
    const out = duelSummary({ ...base, newWins: 1, oldWins: 1, draws: 0, ticks: 200, n: 2 });
    expect(JSON.parse(duelLine(out, true))).toEqual(out);
    expect(duelLine(out, false)).toBe('new AI vs old AI (level 3): 1-1 (draws 0) of 2; new win rate of decided 50%; avg 2s');
  });
});
