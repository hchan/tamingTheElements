import { describe, expect, it } from 'vitest';
import { duelLine, duelSummary } from '../../tools/sim/ai-duel-summary';

const base = { aiLevel: 4, teamSize: 2 as const };

describe('ai-duel-summary audit (1218bg)', () => {
  it('copies every tally field to its own summary field', () => {
    const out = duelSummary({ ...base, newWins: 5, oldWins: 2, draws: 3, ticks: 10 * 50 * 7, n: 10 });
    expect(out).toEqual({ aiLevel: 4, teamSize: 2, matches: 10, newWins: 5, oldWins: 2, draws: 3, newWinRate: 71.4, avgSeconds: 7 });
  });
  it('rate ignores draws and rounds to one decimal (2 of 3 decided is 66.7)', () => {
    expect(duelSummary({ ...base, newWins: 2, oldWins: 1, draws: 9, ticks: 100, n: 12 }).newWinRate).toBe(66.7);
    expect(duelSummary({ ...base, newWins: 0, oldWins: 0, draws: 2, ticks: 100, n: 2 }).newWinRate).toBe(0);
    expect(duelSummary({ ...base, newWins: 0, oldWins: 4, draws: 0, ticks: 100, n: 4 }).newWinRate).toBe(0);
  });
  it('avgSeconds divides ticks by matches and by 50 Hz, rounded', () => {
    expect(duelSummary({ ...base, newWins: 1, oldWins: 1, draws: 0, ticks: 1000, n: 4 }).avgSeconds).toBe(5);
    expect(duelSummary({ ...base, newWins: 1, oldWins: 1, draws: 0, ticks: 1100, n: 4 }).avgSeconds).toBe(6);
  });
  it('text line carries each field in order; json line is the summary', () => {
    const out = duelSummary({ ...base, newWins: 3, oldWins: 1, draws: 2, ticks: 600, n: 6 });
    expect(duelLine(out, false)).toBe('new AI vs old AI (level 4): 3-1 (draws 2) of 6; new win rate of decided 75%; avg 2s');
    expect(duelLine(out, true)).toBe(JSON.stringify(out));
  });
});
