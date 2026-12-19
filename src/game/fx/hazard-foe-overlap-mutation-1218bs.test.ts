import { describe, expect, it } from 'vitest';
import { FOE_OVERLAP_FACTOR, boxesOverlap, foeOverlapAlpha, overlapsFighter } from './hazard-foe-overlap';

const box = { x: 0, y: 0, w: 10, h: 10 };

describe('hazard-foe-overlap exact (mutation audit 1218bs)', () => {
  it('factor is 0.45', () => { expect(FOE_OVERLAP_FACTOR).toBe(0.45); });
  it('boxesOverlap is strict on every edge', () => {
    expect(boxesOverlap(box, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(boxesOverlap(box, { x: 10, y: 0, w: 5, h: 5 })).toBe(false);
    expect(boxesOverlap(box, { x: -5, y: 0, w: 5, h: 5 })).toBe(false);
    expect(boxesOverlap(box, { x: 0, y: 10, w: 5, h: 5 })).toBe(false);
    expect(boxesOverlap(box, { x: 0, y: -5, w: 5, h: 5 })).toBe(false);
    expect(boxesOverlap(box, { x: 9, y: 9, w: 5, h: 5 })).toBe(true);
    expect(boxesOverlap(box, { x: 100, y: 5, w: 5, h: 5 })).toBe(false);
    expect(boxesOverlap(box, { x: 5, y: 100, w: 5, h: 5 })).toBe(false);
  });
  it('foeOverlapAlpha scales only when overlapping', () => {
    expect(foeOverlapAlpha(1, true)).toBe(0.45);
    expect(foeOverlapAlpha(0.8, true)).toBeCloseTo(0.36, 10);
    expect(foeOverlapAlpha(0.8, false)).toBe(0.8);
  });
  it('overlapsFighter honours live and overlap together', () => {
    const cs = [{ x: 100, y: 100, w: 5, h: 5, flags: 1 }, { x: 2, y: 2, w: 5, h: 5, flags: 0 }];
    const each = (fn: (c: (typeof cs)[number]) => void): void => { for (const c of cs) fn(c); };
    expect(overlapsFighter(each, (f) => f === 1, box)).toBe(false);
    expect(overlapsFighter(each, () => true, box)).toBe(true);
    expect(overlapsFighter(each, (f) => f === 0, box)).toBe(true);
    expect(overlapsFighter(() => { return; }, () => true, box)).toBe(false);
  });
});
