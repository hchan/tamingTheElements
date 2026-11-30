import { describe, expect, it } from 'vitest';
import { boxesOverlap, foeOverlapAlpha, FOE_OVERLAP_FACTOR, overlapsFighter } from './hazard-foe-overlap';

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

describe('overlapsFighter', () => {
  const box = { x: 0, y: 0, w: 100, h: 50 };
  const LIVE = 0;
  const live = (flags: number): boolean => flags === LIVE;
  const eachOf = (list: Array<{ x: number; y: number; w: number; h: number; flags: number }>) =>
    (fn: (c: { x: number; y: number; w: number; h: number; flags: number }) => void): void => { list.forEach(fn); };

  it('hits a live fighter overlapping the box', () => {
    expect(overlapsFighter(eachOf([{ x: 90, y: 10, w: 30, h: 30, flags: LIVE }]), live, box)).toBe(true);
  });
  it('ignores a fighter that live() rejects (benched or dead)', () => {
    expect(overlapsFighter(eachOf([{ x: 90, y: 10, w: 30, h: 30, flags: 1 }]), live, box)).toBe(false);
  });
  it('is false when no fighter overlaps', () => {
    expect(overlapsFighter(eachOf([{ x: 200, y: 10, w: 30, h: 30, flags: LIVE }]), live, box)).toBe(false);
  });
  it('visits every fighter, not only the first', () => {
    const list = [
      { x: 200, y: 0, w: 10, h: 10, flags: LIVE },
      { x: 90, y: 10, w: 30, h: 30, flags: 1 },
      { x: 10, y: 10, w: 10, h: 10, flags: LIVE },
    ];
    expect(overlapsFighter(eachOf(list), live, box)).toBe(true);
  });
});
