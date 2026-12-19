import { describe, expect, it } from 'vitest';
import { SHIMMER_FLASH_PEAK, SHIMMER_FLASH_TICKS, SHIMMER_MAX, SHIMMER_MIN, SHIMMER_PERIOD, SHIMMER_STEADY, ghostAlpha, shimmerAlpha, shimmerEndFlash } from './shimmer';

describe('shimmer literal values (audit 1218q)', () => {
  it('pins constants', () => {
    expect([SHIMMER_PERIOD, SHIMMER_MIN, SHIMMER_MAX, SHIMMER_STEADY, SHIMMER_FLASH_TICKS, SHIMMER_FLASH_PEAK]).toEqual([50, 0.3, 0.6, 0.5, 6, 0.5]);
  });
  it('triangle wave at known ticks', () => {
    const at = (t: number): number => shimmerAlpha(t, false);
    expect(at(0)).toBeCloseTo(0.3, 12);
    expect(at(25)).toBeCloseTo(0.6, 12);
    expect(at(50)).toBeCloseTo(0.3, 12);
    expect(at(5)).toBeCloseTo(0.36, 12);
    expect(at(45)).toBeCloseTo(0.36, 12);
    expect(at(-5)).toBeCloseTo(0.36, 12);
    expect(at(125)).toBeCloseTo(0.6, 12);
  });
  it('reduced and non-finite ticks are steady 0.5', () => {
    expect(shimmerAlpha(7, true)).toBe(0.5);
    expect(shimmerAlpha(NaN, false)).toBe(0.5);
    expect(ghostAlpha(7, true, false)).toBe(0.5);
    expect(ghostAlpha(7, true, true)).toBe(0.85);
  });
  it('end flash is linear 0.5 to 0 over 6 ticks', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(shimmerEndFlash).map((v) => Math.round(v * 1e6) / 1e6)).toEqual([0.5, 0.416667, 0.333333, 0.25, 0.166667, 0.083333, 0]);
  });
});
