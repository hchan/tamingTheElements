import { describe, expect, it } from 'vitest';
import { bottomCentreRect, drop, easeToward, lift, originRect, overlap, overlapsAny, slide, type AvoidRect } from './avoid-rects';
import { clearAbove, dropBelow, overlapsAny as calloutOverlapsAny, slideClear } from '../fx/defence-callouts';

const r: AvoidRect = { x: 100, y: 100, w: 50, h: 50 };

describe('avoid-rects', () => {
  it('overlap: exactly gap apart is clear', () => {
    expect(overlap(150, 93, 10, 10, r, 8)).toBe(true);
    expect(overlap(150, 92, 10, 10, r, 8)).toBe(false);
    expect(overlap(82, 120, 10, 10, r, 8)).toBe(false);
    expect(overlap(83, 120, 10, 10, r, 8)).toBe(true);
  });
  it('overlapsAny only reads the first count rects', () => {
    expect(overlapsAny(125, 120, 10, 10, [r], 0, 8)).toBe(false);
    expect(overlapsAny(125, 120, 10, 10, [r], 1, 8)).toBe(true);
  });
  it('lift moves up to r.y - gap and leaves a clear box alone', () => {
    expect(lift(150, 140, 10, 10, [r], 1, 8)).toBe(92);
    expect(lift(900, 140, 10, 10, [r], 1, 8)).toBe(140);
  });
  it('slide picks the nearest free side, drop goes under the rect but not past maxBottom', () => {
    expect(slide(125, 120, 10, 10, [r], 1, 8, 0, 1000, 200, 500, 125)).toBe(168);
    expect(drop(150, 120, 10, 10, [r], 1, 8, 400)).toBe(100 + 50 + 8 + 10);
    expect(drop(150, 120, 10, 10, [r], 1, 8, 150)).toBe(120);
  });
  it('easeToward snaps on snap or inside settle, otherwise moves part way', () => {
    expect(easeToward(0, 10, 16, true, 0.5, 35)).toBe(10);
    expect(easeToward(9.8, 10, 16, false, 0.5, 35)).toBe(10);
    const v = easeToward(0, 10, 35, false, 0.5, 35);
    expect(v).toBeGreaterThan(5);
    expect(v).toBeLessThan(7);
  });
  it('easeToward stays finite for zero tau and non-finite dt', () => {
    expect(easeToward(0, 10, 0, false, 0.5, 0)).toBe(10);
    expect(easeToward(0, 10, 16, false, 0.5, 0)).toBe(10);
    expect(easeToward(0, 10, NaN, false, 0.5, 35)).toBe(0);
    expect(easeToward(0, 10, Infinity, false, 0.5, 35)).toBe(0);
  });
  it('rect builders honour the origin', () => {
    const o = { x: 0, y: 0, w: 0, h: 0 };
    expect(originRect(o, 100, 50, 0.5, 1, 40, 20)).toEqual({ x: 80, y: 30, w: 40, h: 20 });
    expect(bottomCentreRect(o, 100, 50, 20, 20)).toEqual({ x: 80, y: 30, w: 40, h: 20 });
  });
});

describe('fx/defence-callouts wraps the shared solver', () => {
  const rects: AvoidRect[] = [r, { x: 160, y: 90, w: 40, h: 60 }];
  it('gives the same answers as the count-based helpers', () => {
    expect(calloutOverlapsAny(140, 120, 10, 10, rects, 8)).toBe(overlapsAny(140, 120, 10, 10, rects, rects.length, 8));
    expect(clearAbove(140, 120, 10, 10, rects, 8)).toBe(lift(140, 120, 10, 10, rects, rects.length, 8));
    expect(slideClear(140, 120, 10, 10, rects, 8, 0, 400, 200, 200, 140)).toBe(slide(140, 120, 10, 10, rects, rects.length, 8, 0, 400, 200, 200, 140));
    expect(dropBelow(140, 120, 10, 10, rects, 8, 400)).toBe(drop(140, 120, 10, 10, rects, rects.length, 8, 400));
  });
});
