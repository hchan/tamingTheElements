import { describe, expect, it } from 'vitest';
import { labelHintAlpha } from './terrain-view-consts';

// 4000 ms hint at 20 ms/tick = 200 ticks, then a 160 ms (8 tick) fade.
describe('labelHintAlpha', () => {
  it('is fully opaque when first seen', () => {
    expect(labelHintAlpha(0)).toBe(1);
  });

  it('stays opaque until the fade window opens', () => {
    expect(labelHintAlpha(100)).toBe(1);
    expect(labelHintAlpha(192)).toBe(1);
  });

  it('fades linearly across the last 8 ticks', () => {
    expect(labelHintAlpha(196)).toBeCloseTo(0.5, 5);
    expect(labelHintAlpha(199)).toBeCloseTo(0.125, 5);
  });

  it('is gone at and after the hint lifetime', () => {
    expect(labelHintAlpha(200)).toBe(0);
    expect(labelHintAlpha(5000)).toBe(0);
  });

  it('never leaves 0..1 and never rises as time passes', () => {
    let prev = 1;
    for (let t = -50; t < 400; t++) {
      const a = labelHintAlpha(t);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(1);
      if (t >= 0) expect(a).toBeLessThanOrEqual(prev);
      if (t >= 0) prev = a;
    }
  });
});
