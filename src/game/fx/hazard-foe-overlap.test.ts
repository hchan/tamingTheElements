import { describe, expect, it } from 'vitest';
import { boxesOverlap, foeOverlapAlpha, FOE_OVERLAP_FACTOR } from './hazard-foe-overlap';

describe('hazard glyphs over a fighter', () => {
  it('dims only while overlapping', () => {
    expect(foeOverlapAlpha(0.8, false)).toBe(0.8);
    expect(foeOverlapAlpha(0.8, true)).toBeCloseTo(0.8 * FOE_OVERLAP_FACTOR);
    expect(foeOverlapAlpha(0.8, true)).toBeGreaterThan(0.2);
  });
  it('detects box overlap, not mere touching', () => {
    const lane = { x: 0, y: 0, w: 100, h: 50 };
    expect(boxesOverlap(lane, { x: 90, y: 10, w: 30, h: 30 })).toBe(true);
    expect(boxesOverlap(lane, { x: 100, y: 10, w: 30, h: 30 })).toBe(false);
    expect(boxesOverlap(lane, { x: 10, y: 60, w: 30, h: 30 })).toBe(false);
  });
});
