import { describe, expect, it } from 'vitest';
import { duelLine, duelSummary } from '../../tools/sim/ai-duel-summary';

const base = { aiLevel: 2, teamSize: 3 as const };

describe('ai-duel-summary mutation audit', () => {
  it('computes rate from decided games only and rounds to one decimal', () => {
    expect(duelSummary({ ...base, newWins: 2, oldWins: 1, draws: 7, ticks: 0, n: 10 }).newWinRate).toBe(66.7);
    expect(duelSummary({ ...base, newWins: 0, oldWins: 0, draws: 3, ticks: 50, n: 3 }).newWinRate).toBe(0);
    expect(duelSummary({ ...base, newWins: 0, oldWins: 5, draws: 0, ticks: 50, n: 5 }).newWinRate).toBe(0);
    expect(duelSummary({ ...base, newWins: 5, oldWins: 0, draws: 0, ticks: 50, n: 5 }).newWinRate).toBe(100);
    expect(duelSummary({ ...base, newWins: 1, oldWins: 7, draws: 0, ticks: 50, n: 8 }).newWinRate).toBe(12.5);
    expect(duelSummary({ ...base, newWins: 1, oldWins: 15, draws: 0, ticks: 50, n: 16 }).newWinRate).toBe(6.3);
  });

  it('rounds average seconds from ticks at 50 Hz and passes every field through', () => {
    // 125 ticks/match = 2.5 s rounds up to 3; 124 = 2.48 s rounds to 2.
    expect(duelSummary({ ...base, newWins: 1, oldWins: 1, draws: 0, ticks: 250, n: 2 }).avgSeconds).toBe(3);
    expect(duelSummary({ ...base, newWins: 1, oldWins: 1, draws: 0, ticks: 248, n: 2 }).avgSeconds).toBe(2);
    expect(duelSummary({ aiLevel: 2, teamSize: 3, newWins: 4, oldWins: 5, draws: 6, ticks: 3000, n: 15 })).toEqual({
      aiLevel: 2, teamSize: 3, matches: 15, newWins: 4, oldWins: 5, draws: 6, newWinRate: 44.4, avgSeconds: 4,
    });
  });

  it('formats the text line field by field and json as plain stringify', () => {
    const out = duelSummary({ aiLevel: 2, teamSize: 3, newWins: 4, oldWins: 5, draws: 6, ticks: 3000, n: 15 });
    expect(duelLine(out, false)).toBe('new AI vs old AI (level 2): 4-5 (draws 6) of 15; new win rate of decided 44.4%; avg 4s');
    expect(duelLine(out, true)).toBe(JSON.stringify(out));
    expect(duelLine(out, true)).not.toContain('new AI vs old AI');
  });
});
