import { describe, expect, it } from 'vitest';
import { firstCover, segmentCrossesRect } from './cover-line';

const R = { x: 100, y: 100, w: 50, h: 50 };

describe('cover line', () => {
  it('crosses a rock between two points', () => {
    expect(segmentCrossesRect(0, 125, 300, 125, R)).toBe(true);
    expect(segmentCrossesRect(0, 0, 300, 300, R)).toBe(true);
  });
  it('clear above, short of, and past the rock', () => {
    expect(segmentCrossesRect(0, 50, 300, 50, R)).toBe(false);
    expect(segmentCrossesRect(0, 125, 90, 125, R)).toBe(false);
    expect(segmentCrossesRect(160, 125, 300, 125, R)).toBe(false);
  });
  it('an edge graze does not count; a start inside does', () => {
    expect(segmentCrossesRect(0, 100, 300, 100, R)).toBe(false);
    expect(segmentCrossesRect(120, 120, 300, 300, R)).toBe(true);
  });
  it('vertical segments and first-hit index', () => {
    expect(segmentCrossesRect(125, 0, 125, 300, R)).toBe(true);
    expect(segmentCrossesRect(99, 0, 99, 300, R)).toBe(false);
    expect(firstCover(0, 125, 300, 125, [{ x: 500, y: 0, w: 5, h: 5 }, R])).toBe(1);
    expect(firstCover(0, 0, 10, 0, [R])).toBe(-1);
    expect(firstCover(0, 0, 10, 0, [])).toBe(-1);
  });
});
