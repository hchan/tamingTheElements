import { describe, expect, it } from 'vitest';

import { aabbContainsPoint, aabbOverlap } from './aabb';
import { DIR8_X, DIR8_Y, dir8FromSigns } from './dir8';

const a = { x: 10, y: 20, w: 30, h: 40 };

describe('aabbOverlap edges on every side', () => {
  it('touching on each of the four sides is not an overlap, one pixel in is', () => {
    expect(aabbOverlap(a, { x: 40, y: 20, w: 5, h: 40 })).toBe(false); // right edge
    expect(aabbOverlap(a, { x: 39, y: 20, w: 5, h: 40 })).toBe(true);
    expect(aabbOverlap(a, { x: 5, y: 20, w: 5, h: 40 })).toBe(false); // left edge
    expect(aabbOverlap(a, { x: 6, y: 20, w: 5, h: 40 })).toBe(true);
    expect(aabbOverlap(a, { x: 10, y: 60, w: 30, h: 5 })).toBe(false); // bottom edge
    expect(aabbOverlap(a, { x: 10, y: 59, w: 30, h: 5 })).toBe(true);
    expect(aabbOverlap(a, { x: 10, y: 15, w: 30, h: 5 })).toBe(false); // top edge
    expect(aabbOverlap(a, { x: 10, y: 16, w: 30, h: 5 })).toBe(true);
  });

  it('is symmetric and needs both axes to overlap', () => {
    const far = { x: 100, y: 25, w: 5, h: 5 };
    expect(aabbOverlap(a, far)).toBe(false);
    expect(aabbOverlap(far, a)).toBe(false);
    const below = { x: 15, y: 200, w: 5, h: 5 };
    expect(aabbOverlap(a, below)).toBe(false);
    expect(aabbOverlap(below, a)).toBe(false);
    const diag = { x: 30, y: 50, w: 30, h: 40 };
    expect(aabbOverlap(a, diag)).toBe(true);
    expect(aabbOverlap(diag, a)).toBe(true);
  });

  it('contained and identical boxes overlap; zero-size boxes overlap only strictly inside', () => {
    expect(aabbOverlap(a, a)).toBe(true);
    expect(aabbOverlap(a, { x: 15, y: 25, w: 2, h: 2 })).toBe(true);
    expect(aabbOverlap({ x: 15, y: 25, w: 2, h: 2 }, a)).toBe(true);
    // Strict `<` (golden-pinned): a zero-size box strictly inside still overlaps; on an edge it does not.
    expect(aabbOverlap(a, { x: 20, y: 30, w: 0, h: 5 })).toBe(true);
    expect(aabbOverlap(a, { x: 20, y: 30, w: 5, h: 0 })).toBe(true);
    expect(aabbOverlap(a, { x: 10, y: 30, w: 0, h: 5 })).toBe(false); // left edge
    expect(aabbOverlap(a, { x: 40, y: 30, w: 0, h: 5 })).toBe(false); // right edge
    expect(aabbOverlap(a, { x: 20, y: 20, w: 5, h: 0 })).toBe(false); // top edge
    expect(aabbOverlap(a, { x: 20, y: 60, w: 5, h: 0 })).toBe(false); // bottom edge
  });
});

describe('aabbContainsPoint half-open on every side', () => {
  it('includes the top-left corner and excludes the far edges', () => {
    expect(aabbContainsPoint(a, 10, 20)).toBe(true);
    expect(aabbContainsPoint(a, 9, 20)).toBe(false);
    expect(aabbContainsPoint(a, 10, 19)).toBe(false);
    expect(aabbContainsPoint(a, 39, 59)).toBe(true);
    expect(aabbContainsPoint(a, 40, 59)).toBe(false);
    expect(aabbContainsPoint(a, 39, 60)).toBe(false);
    expect(aabbContainsPoint(a, 40, 60)).toBe(false);
  });

  it('needs both axes inside', () => {
    expect(aabbContainsPoint(a, 20, 0)).toBe(false);
    expect(aabbContainsPoint(a, 20, 100)).toBe(false);
    expect(aabbContainsPoint(a, 0, 30)).toBe(false);
    expect(aabbContainsPoint(a, 100, 30)).toBe(false);
    expect(aabbContainsPoint(a, 25, 40)).toBe(true);
  });

  it('a zero-size box contains nothing', () => {
    expect(aabbContainsPoint({ x: 5, y: 5, w: 0, h: 0 }, 5, 5)).toBe(false);
  });
});

describe('dir8 table and sign lookup', () => {
  it('lists the eight directions in the documented order', () => {
    expect([...DIR8_X]).toEqual([1, 1, 0, -1, -1, -1, 0, 1]);
    expect([...DIR8_Y]).toEqual([0, -1, -1, -1, 0, 1, 1, 1]);
  });

  it('maps every sign pair to its index and normalises magnitudes', () => {
    expect(dir8FromSigns(1, 0)).toBe(0);
    expect(dir8FromSigns(7, 7)).toBe(7);
    expect(dir8FromSigns(-9, 2)).toBe(5);
    expect(dir8FromSigns(-9, 0)).toBe(4);
    expect(dir8FromSigns(0, -4)).toBe(2);
    expect(dir8FromSigns(0, 4)).toBe(6);
    expect(dir8FromSigns(-2, -2)).toBe(3);
    expect(dir8FromSigns(2, -2)).toBe(1);
  });

  it('zero on both axes is -1, also for negative zero', () => {
    expect(dir8FromSigns(0, 0)).toBe(-1);
    expect(dir8FromSigns(-0, 0)).toBe(-1);
  });
});
