import { describe, expect, it } from "vitest";
import { FOE_OVERLAP_FACTOR, boxesOverlap, foeOverlapAlpha, overlapsFighter } from "./hazard-foe-overlap";

const B = { x: 0, y: 0, w: 10, h: 10 };

describe("hazard-foe-overlap mutation audit", () => {
  it("boxesOverlap is strict on every edge and true on partial overlap", () => {
    expect(boxesOverlap(B, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(boxesOverlap(B, { x: 10, y: 0, w: 5, h: 10 })).toBe(false);
    expect(boxesOverlap({ x: 10, y: 0, w: 5, h: 10 }, B)).toBe(false);
    expect(boxesOverlap(B, { x: 0, y: 10, w: 10, h: 5 })).toBe(false);
    expect(boxesOverlap({ x: 0, y: 10, w: 10, h: 5 }, B)).toBe(false);
    expect(boxesOverlap(B, { x: 9, y: 0, w: 5, h: 10 })).toBe(true);
    expect(boxesOverlap(B, { x: 0, y: 9, w: 10, h: 5 })).toBe(true);
    expect(boxesOverlap(B, { x: 20, y: 5, w: 5, h: 5 })).toBe(false);
    expect(boxesOverlap(B, { x: 5, y: 20, w: 5, h: 5 })).toBe(false);
  });
  it("alpha dims only on overlap", () => {
    expect(FOE_OVERLAP_FACTOR).toBe(0.45);
    expect(foeOverlapAlpha(1, true)).toBe(0.45);
    expect(foeOverlapAlpha(0.8, false)).toBe(0.8);
  });
  it("overlapsFighter needs a live AND overlapping fighter", () => {
    const cs = [{ x: 0, y: 0, w: 10, h: 10, flags: 1 }, { x: 50, y: 50, w: 10, h: 10, flags: 0 }];
    const each = (fn: (c: (typeof cs)[number]) => void): void => { cs.forEach(fn); };
    const live = (f: number): boolean => f === 1;
    expect(overlapsFighter(each, live, { x: 5, y: 5, w: 2, h: 2 })).toBe(true);
    expect(overlapsFighter(each, live, { x: 51, y: 51, w: 2, h: 2 })).toBe(false);
    expect(overlapsFighter(each, live, { x: 100, y: 100, w: 2, h: 2 })).toBe(false);
    expect(overlapsFighter(each, () => false, { x: 5, y: 5, w: 2, h: 2 })).toBe(false);
  });
});
