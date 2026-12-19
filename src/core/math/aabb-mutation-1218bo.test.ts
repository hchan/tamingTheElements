import { describe, expect, it } from 'vitest';
import { aabbContainsPoint, aabbOverlap } from './aabb';

const A = { x: 10, y: 20, w: 30, h: 40 };

describe('aabb exact (1218bo)', () => {
  it('overlaps on interior intersection', () => {
    expect(aabbOverlap(A, { x: 39, y: 59, w: 5, h: 5 })).toBe(true);
    expect(aabbOverlap(A, { x: 5, y: 15, w: 6, h: 6 })).toBe(true);
    expect(aabbOverlap(A, { x: 12, y: 22, w: 1, h: 1 })).toBe(true);
    expect(aabbOverlap({ x: 12, y: 22, w: 1, h: 1 }, A)).toBe(true);
  });
  it('touching edges do not overlap on each side', () => {
    expect(aabbOverlap(A, { x: 40, y: 20, w: 5, h: 40 })).toBe(false);
    expect(aabbOverlap(A, { x: 5, y: 20, w: 5, h: 40 })).toBe(false);
    expect(aabbOverlap(A, { x: 10, y: 60, w: 30, h: 5 })).toBe(false);
    expect(aabbOverlap(A, { x: 10, y: 15, w: 30, h: 5 })).toBe(false);
  });
  it('separated on one axis only is false', () => {
    expect(aabbOverlap(A, { x: 50, y: 30, w: 5, h: 5 })).toBe(false);
    expect(aabbOverlap(A, { x: 20, y: 70, w: 5, h: 5 })).toBe(false);
  });
  it('point containment is inclusive at top-left, exclusive at far edges', () => {
    expect(aabbContainsPoint(A, 10, 20)).toBe(true);
    expect(aabbContainsPoint(A, 39, 59)).toBe(true);
    expect(aabbContainsPoint(A, 40, 30)).toBe(false);
    expect(aabbContainsPoint(A, 20, 60)).toBe(false);
    expect(aabbContainsPoint(A, 9, 30)).toBe(false);
    expect(aabbContainsPoint(A, 20, 19)).toBe(false);
  });
});
