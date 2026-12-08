import { describe, expect, it } from 'vitest';
import { expectedPair, pairResidual, wilson } from '../../tools/sim/pair-stats';

describe('pair-stats (tools/sim/pair-stats.ts)', () => {
  it('wilson matches known values and brackets the rate', () => {
    const a = wilson(50, 100);
    expect(a.lo).toBeCloseTo(0.4038, 3);
    expect(a.hi).toBeCloseTo(0.5962, 3);
    const z = wilson(0, 10);
    expect(z.lo).toBe(0);
    expect(z.hi).toBeCloseTo(0.2775, 3);
    expect(wilson(0, 0)).toEqual({ lo: 0, hi: 1 });
  });
  it('wilson narrows with n', () => {
    const s = wilson(60, 100), l = wilson(600, 1000);
    expect(l.hi - l.lo).toBeLessThan(s.hi - s.lo);
  });
  it('expectedPair adds the two race effects around 0.5 and clamps', () => {
    expect(expectedPair(0.5, 0.5)).toBe(0.5);
    expect(expectedPair(0.55, 0.52)).toBeCloseTo(0.57, 10);
    expect(expectedPair(0.9, 0.9)).toBe(1);
    expect(expectedPair(0.1, 0.1)).toBe(0);
  });
  it('residual is zero for a pair at its expectation and flags a real synergy', () => {
    const none = pairResidual(57, 100, 0.55, 0.52);
    expect(none.residual).toBeCloseTo(0, 10);
    expect(none.significant).toBe(false);
    const syn = pairResidual(700, 1000, 0.5, 0.5);
    expect(syn.residual).toBeCloseTo(0.2, 10);
    expect(syn.significant).toBe(true);
    expect(pairResidual(0, 0, 0.5, 0.5).significant).toBe(false);
  });
});
