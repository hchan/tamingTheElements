import { describe, expect, it } from 'vitest';
import { firstCover, segmentCrossesRect } from './cover-line';

const R = { x: 100, y: 100, w: 50, h: 50 };

describe('cover-line audit', () => {
  it('direction does not matter and touching ends or corners do not count', () => {
    expect(segmentCrossesRect(300, 125, 0, 125, R)).toBe(true);
    expect(segmentCrossesRect(125, 300, 125, 0, R)).toBe(true);
    expect(segmentCrossesRect(0, 125, 100, 125, R)).toBe(false);
    expect(segmentCrossesRect(150, 125, 300, 125, R)).toBe(false);
    expect(segmentCrossesRect(125, 0, 125, 100, R)).toBe(false);
    expect(segmentCrossesRect(50, 150, 150, 50, R)).toBe(false);
    expect(segmentCrossesRect(300, 125, 160, 125, R)).toBe(false);
  });
  it('parallel segments on or outside the slab edges miss, inside hit', () => {
    expect(segmentCrossesRect(0, 150, 300, 150, R)).toBe(false);
    expect(segmentCrossesRect(0, 149, 300, 149, R)).toBe(true);
    expect(segmentCrossesRect(0, 100, 300, 100, R)).toBe(false);
    expect(segmentCrossesRect(100, 0, 100, 300, R)).toBe(false);
    expect(segmentCrossesRect(150, 0, 150, 300, R)).toBe(false);
    expect(segmentCrossesRect(101, 0, 101, 300, R)).toBe(true);
    expect(segmentCrossesRect(0, 125, 130, 125, R)).toBe(true);
  });
  it('firstCover returns the first hit index and skips misses', () => {
    const far = { x: 500, y: 0, w: 5, h: 5 };
    expect(firstCover(0, 125, 300, 125, [R, R])).toBe(0);
    expect(firstCover(0, 0, 10, 0, [far, R])).toBe(-1);
    expect(firstCover(0, 125, 300, 125, [far, far, R])).toBe(2);
  });
});
