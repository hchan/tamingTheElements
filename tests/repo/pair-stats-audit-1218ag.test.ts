import { describe, expect, it } from 'vitest';
import { expectedPair, pairResidual, wilson } from '../../tools/sim/pair-stats';

describe('pair-stats audit 1218ag', () => {
  it('wilson: empty sample, symmetric case, clamps and z', () => {
    expect(wilson(0, 0)).toEqual({ lo: 0, hi: 1 });
    const w = wilson(5, 10);
    expect(w.lo).toBeCloseTo(0.2366, 3);
    expect(w.hi).toBeCloseTo(0.7634, 3);
    expect(wilson(0, 10).lo).toBe(0);
    expect(wilson(10, 10).hi).toBe(1);
    expect(wilson(10, 10).lo).toBeCloseTo(0.7225, 3);
    const z0 = wilson(3, 10, 0);
    expect(z0.lo).toBeCloseTo(0.3, 10);
    expect(z0.hi).toBeCloseTo(0.3, 10);
  });

  it('expectedPair adds the effects and clamps', () => {
    expect(expectedPair(0.6, 0.7)).toBeCloseTo(0.8, 10);
    expect(expectedPair(0.5, 0.5)).toBe(0.5);
    expect(expectedPair(0.9, 0.9)).toBe(1);
    expect(expectedPair(0.1, 0.1)).toBe(0);
  });

  it('pairResidual: n=0, significance on both sides and inside', () => {
    const z = pairResidual(0, 0, 0.5, 0.5);
    expect(z.p).toBe(0.5);
    expect(z.significant).toBe(false);
    const hiExp = pairResidual(50, 100, 0.8, 0.5);
    expect(hiExp.expected).toBeCloseTo(0.8, 10);
    expect(hiExp.residual).toBeCloseTo(-0.3, 10);
    expect(hiExp.significant).toBe(true);
    expect(pairResidual(50, 100, 0.2, 0.5).significant).toBe(true);
    expect(pairResidual(50, 100, 0.5, 0.5).significant).toBe(false);
  });
});
