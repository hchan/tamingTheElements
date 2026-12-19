import { describe, expect, it } from 'vitest';
import { RoundPhase as P } from '../../src/core/data/arcade';
import { measure, median, reducePacing } from '../../tools/sim/round-pacing';

describe('round pacing audit (1218o)', () => {
  it('ignores a KO before any fight, repeated phase ticks, and an unfinished final round', () => {
    expect(reducePacing([P.ko, P.ko, P.fight, P.fight, P.ko])).toEqual({ roundLengths: [2], koGaps: [] });
    expect(reducePacing([P.fight, P.fight, P.fight])).toEqual({ roundLengths: [], koGaps: [] });
    expect(reducePacing([])).toEqual({ roundLengths: [], koGaps: [] });
  });

  it('measures from tick 0 and pairs each KO gap with the next fight start only', () => {
    const t = [P.fight, P.fight, P.ko, P.ko, P.ko, P.fight, P.ko, P.roundEnd, P.roundEnd, P.fight];
    expect(reducePacing(t)).toEqual({ roundLengths: [2, 1], koGaps: [3, 3] });
  });

  it('median is order independent, exact on 1 and 2 elements, and does not mutate input', () => {
    const xs = [10, 2, 33, 4];
    expect(median(xs)).toBe(7);
    expect(xs).toEqual([10, 2, 33, 4]);
    expect(median([9])).toBe(9);
    expect(median([2, 8])).toBe(5);
    expect(median([100, 5, 7])).toBe(7);
    expect(median([3, 1, 2, 10, 11])).toBe(3);
  });

  it('measure reports consistent counts and medians', () => {
    const m = measure(2, 1, 'lavax', 'lavax', 3) as {
      matches: { roundLengths: number[]; koGaps: number[] }[];
      rounds: number;
      koGapCount: number;
      medianRoundLength: number | null;
      medianKoToNextRound: number | null;
      a: string;
      aiLevel: number;
    };
    expect(m.matches).toHaveLength(2);
    expect(m.a).toBe('lavax');
    expect(m.aiLevel).toBe(3);
    const lens = m.matches.flatMap((x) => x.roundLengths);
    const gaps = m.matches.flatMap((x) => x.koGaps);
    expect(m.rounds).toBe(lens.length);
    expect(m.koGapCount).toBe(gaps.length);
    expect(m.medianRoundLength).toBe(median(lens));
    expect(m.medianKoToNextRound).toBe(median(gaps));
  });
});
