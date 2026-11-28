import { describe, expect, it } from 'vitest';
import { RoundPhase as P } from '../../src/core/data/arcade';
import { measure, median, reducePacing } from '../../tools/sim/round-pacing';

describe('round pacing tool (tools/sim/round-pacing.ts)', () => {
  it('reduces a phase trace to round lengths and KO gaps', () => {
    const trace = [P.intro, P.intro, P.fight, P.fight, P.fight, P.ko, P.ko, P.roundEnd, P.intro, P.fight, P.fight, P.ko, P.over];
    expect(reducePacing(trace)).toEqual({ roundLengths: [3, 2], koGaps: [4] });
  });
  it('median handles empty, odd and even', () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
  it('measures a real seeded match deterministically', () => {
    const run = (): unknown => measure(1, 1, 'lavax', 'lavax', 3);
    expect(run()).toEqual(run());
    expect((run() as { rounds: number }).rounds).toBeGreaterThan(0);
  });
});
