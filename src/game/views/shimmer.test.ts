import { describe, expect, it } from 'vitest';
import { SHIMMER_FLASH_PEAK, SHIMMER_FLASH_TICKS, SHIMMER_MAX, SHIMMER_MIN, SHIMMER_PERIOD, SHIMMER_STEADY, ghostAlpha, shimmerAlpha, shimmerEndFlash } from './shimmer';

describe('ghostAlpha', () => {
  it('is steady 0.85 when revealed, else the shimmer', () => {
    for (let t = 0; t < SHIMMER_PERIOD * 2; t++) {
      expect(ghostAlpha(t, false, true)).toBe(0.85);
      expect(ghostAlpha(t, true, true)).toBe(0.85);
      expect(ghostAlpha(t, false, false)).toBe(shimmerAlpha(t, false));
    }
  });
});

describe('shimmer', () => {
  it('pulses within 0.3-0.6 and varies over a period', () => {
    const seen = new Set<number>();
    for (let t = 0; t < SHIMMER_PERIOD * 2; t++) {
      const a = shimmerAlpha(t, false);
      expect(a).toBeGreaterThanOrEqual(SHIMMER_MIN - 1e-9);
      expect(a).toBeLessThanOrEqual(SHIMMER_MAX + 1e-9);
      seen.add(a);
    }
    expect(seen.size).toBeGreaterThan(10);
    expect(shimmerAlpha(0, false)).toBeCloseTo(SHIMMER_MIN);
    expect(shimmerAlpha(SHIMMER_PERIOD / 2, false)).toBeCloseTo(SHIMMER_MAX);
  });
  it('is deterministic and periodic in the tick', () => {
    expect(shimmerAlpha(7, false)).toBe(shimmerAlpha(7, false));
    expect(shimmerAlpha(7, false)).toBeCloseTo(shimmerAlpha(7 + SHIMMER_PERIOD, false));
  });
  it('stays at 0.5 under reduced motion', () => {
    for (let t = 0; t < SHIMMER_PERIOD; t++) expect(shimmerAlpha(t, true)).toBe(SHIMMER_STEADY);
  });
  it('end flash is a one-shot that peaks at the drop and is gone after its length', () => {
    expect(shimmerEndFlash(-1)).toBe(0);
    expect(shimmerEndFlash(0)).toBe(SHIMMER_FLASH_PEAK);
    expect(shimmerEndFlash(3)).toBeLessThan(shimmerEndFlash(1));
    expect(shimmerEndFlash(SHIMMER_FLASH_TICKS)).toBe(0);
  });
  it('treats non-finite input as steady / no flash', () => {
    expect(shimmerAlpha(NaN, false)).toBe(SHIMMER_STEADY);
    expect(shimmerAlpha(Infinity, false)).toBe(SHIMMER_STEADY);
    expect(shimmerEndFlash(NaN)).toBe(0);
    expect(shimmerEndFlash(Infinity)).toBe(0);
    expect(shimmerEndFlash(-Infinity)).toBe(0);
  });
});
