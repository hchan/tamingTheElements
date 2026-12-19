import { describe, expect, it } from 'vitest';
import { aabbContainsPoint, aabbOverlap } from './aabb';

const a = { x: 0, y: 0, w: 10, h: 10 };

describe('aabb audit', () => {
  it('touching edges on every side do not overlap, one unit of overlap does', () => {
    expect(aabbOverlap(a, { x: 10, y: 0, w: 5, h: 10 })).toBe(false);
    expect(aabbOverlap(a, { x: -5, y: 0, w: 5, h: 10 })).toBe(false);
    expect(aabbOverlap(a, { x: 0, y: 10, w: 10, h: 5 })).toBe(false);
    expect(aabbOverlap(a, { x: 0, y: -5, w: 10, h: 5 })).toBe(false);
    expect(aabbOverlap(a, { x: 9, y: 0, w: 5, h: 10 })).toBe(true);
    expect(aabbOverlap(a, { x: -4, y: 0, w: 5, h: 10 })).toBe(true);
    expect(aabbOverlap(a, { x: 0, y: 9, w: 10, h: 5 })).toBe(true);
    expect(aabbOverlap(a, { x: 0, y: -4, w: 10, h: 5 })).toBe(true);
  });
  it('separated on one axis only is not an overlap, and overlap is symmetric', () => {
    expect(aabbOverlap(a, { x: 3, y: 50, w: 4, h: 4 })).toBe(false);
    expect(aabbOverlap(a, { x: 50, y: 3, w: 4, h: 4 })).toBe(false);
    const b = { x: 5, y: 5, w: 10, h: 10 };
    expect(aabbOverlap(b, a)).toBe(aabbOverlap(a, b));
    expect(aabbOverlap({ x: 2, y: 2, w: 2, h: 2 }, a)).toBe(true);
  });
  it('contains point: min edge inclusive, max edge exclusive, per axis', () => {
    expect(aabbContainsPoint(a, 0, 5)).toBe(true);
    expect(aabbContainsPoint(a, 5, 0)).toBe(true);
    expect(aabbContainsPoint(a, 9, 9)).toBe(true);
    expect(aabbContainsPoint(a, -1, 5)).toBe(false);
    expect(aabbContainsPoint(a, 5, -1)).toBe(false);
    expect(aabbContainsPoint(a, 10, 5)).toBe(false);
    expect(aabbContainsPoint(a, 5, 10)).toBe(false);
  });
});
