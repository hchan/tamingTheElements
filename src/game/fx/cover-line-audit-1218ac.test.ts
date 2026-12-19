import { describe, expect, it } from "vitest";
import { firstCover, segmentCrossesRect } from "./cover-line";

const R = { x: 10, y: 10, w: 10, h: 10 };

describe("cover-line mutation audit", () => {
  it("crossing, missing, and edge-touch only", () => {
    expect(segmentCrossesRect(0, 15, 30, 15, R)).toBe(true);
    expect(segmentCrossesRect(30, 15, 0, 15, R)).toBe(true);
    expect(segmentCrossesRect(15, 0, 15, 30, R)).toBe(true);
    expect(segmentCrossesRect(15, 30, 15, 0, R)).toBe(true);
    expect(segmentCrossesRect(0, 0, 30, 30, R)).toBe(true);
    expect(segmentCrossesRect(0, 5, 30, 5, R)).toBe(false);
    expect(segmentCrossesRect(0, 25, 30, 25, R)).toBe(false);
    expect(segmentCrossesRect(5, 0, 5, 30, R)).toBe(false);
    expect(segmentCrossesRect(25, 0, 25, 30, R)).toBe(false);
    expect(segmentCrossesRect(0, 10, 30, 10, R)).toBe(false);
    expect(segmentCrossesRect(0, 20, 30, 20, R)).toBe(false);
    expect(segmentCrossesRect(10, 0, 10, 30, R)).toBe(false);
    expect(segmentCrossesRect(20, 0, 20, 30, R)).toBe(false);
  });
  it("segment ending short of or starting inside the rect", () => {
    expect(segmentCrossesRect(0, 15, 9, 15, R)).toBe(false);
    expect(segmentCrossesRect(0, 15, 10, 15, R)).toBe(false);
    expect(segmentCrossesRect(0, 15, 11, 15, R)).toBe(true);
    expect(segmentCrossesRect(15, 15, 15, 15, R)).toBe(true);
    expect(segmentCrossesRect(12, 12, 18, 18, R)).toBe(true);
    expect(segmentCrossesRect(30, 15, 21, 15, R)).toBe(false);
    expect(segmentCrossesRect(0, 0, 9, 30, R)).toBe(false);
    expect(segmentCrossesRect(0, 0, 30, 9, R)).toBe(false);
  });
  it("firstCover returns the first hit index or -1", () => {
    const ps = [{ x: 100, y: 100, w: 5, h: 5 }, R, { x: 12, y: 12, w: 3, h: 3 }];
    expect(firstCover(0, 15, 30, 15, ps)).toBe(1);
    expect(firstCover(0, 0, 3, 3, ps)).toBe(-1);
    expect(firstCover(0, 0, 3, 3, [])).toBe(-1);
  });
  it("a rect behind the segment start is not crossed", () => {
    expect(segmentCrossesRect(25, 15, 35, 15, R)).toBe(false);
    expect(segmentCrossesRect(15, 25, 15, 35, R)).toBe(false);
  });
  it("firstCover reaches the last patch", () => {
    expect(firstCover(0, 15, 30, 15, [{ x: 100, y: 100, w: 5, h: 5 }, R])).toBe(1);
  });
});
