import { describe, expect, it } from 'vitest';
import { runDuel } from '../../tools/sim/ai-duel';
import type { MatchOptions, MatchResult } from '../../tools/sim/run-match';

const stub = (winners: string[], seen: MatchOptions[]) => (o: MatchOptions): MatchResult => {
  seen.push(o);
  return { winner: winners[(seen.length - 1) % winners.length], ticks: 100 } as unknown as MatchResult;
};

describe('runDuel', () => {
  it('tallies scripted winners over races^2 x seeds matches', () => {
    const seen: MatchOptions[] = [];
    const cycle = ['a', 'b', 'a', 'draw', 'b'];
    const out = runDuel({ aiLevel: 2, seeds: 3, teamSize: 1 }, stub(cycle, seen), ['x', 'y']);
    expect(seen).toHaveLength(12);
    const played = Array.from({ length: 12 }, (_, i) => cycle[i % cycle.length]);
    expect(out).toEqual({
      aiLevel: 2, teamSize: 1, n: 12, ticks: 1200,
      newWins: played.filter((w) => w === 'a').length,
      oldWins: played.filter((w) => w === 'b').length,
      draws: played.filter((w) => w === 'draw').length,
    });
  });

  it('passes seed, side swap, ruleset and frozen opponent to each match', () => {
    const seen: MatchOptions[] = [];
    runDuel({ aiLevel: 4, seeds: 3, teamSize: 2 }, stub(['a'], seen), ['x', 'y']);
    expect(seen.slice(0, 3).map((o) => [o.raceA, o.raceB, o.seed, o.aIsTeam0])).toEqual([
      ['x', 'x', 1000, true], ['x', 'x', 1001, false], ['x', 'x', 1002, true],
    ]);
    expect(seen[3]?.raceB).toBe('y');
    for (const o of seen) expect(o).toMatchObject({ ruleset: 'arcade', frozenV1: 'b', aiLevel: 4, teamSize: 2 });
  });
});
