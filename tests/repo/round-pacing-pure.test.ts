import { describe, expect, it } from 'vitest';
import { median, reducePacing } from '../../tools/sim/round-pacing';

// RoundPhase: intro 0, fight 1, ko 2, roundEnd 3, over 4
describe('round-pacing reducePacing', () => {
  it('returns empty lists for an empty trace', () => {
    expect(reducePacing([])).toEqual({ roundLengths: [], koGaps: [] });
  });

  it('measures round length and the KO-to-next-fight gap', () => {
    // fight starts t=2, KO at t=5 (length 3), next fight at t=9 (gap 4), KO at t=12 (length 3)
    const phases = [0, 0, 1, 1, 1, 2, 2, 3, 3, 1, 1, 1, 2];
    expect(reducePacing(phases)).toEqual({ roundLengths: [3, 3], koGaps: [4] });
  });

  it('ignores a KO with no preceding fight', () => {
    expect(reducePacing([0, 2, 2, 4])).toEqual({ roundLengths: [], koGaps: [] });
  });
});

describe('round-pacing median', () => {
  it('is null for no values', () => {
    expect(median([])).toBeNull();
  });
  it('handles odd, even and unsorted input', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});
