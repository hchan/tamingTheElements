import { describe, expect, it } from "vitest";
import { drop, easeToward, overlap, slide } from "./avoid-rects";

const rect = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

describe("avoid-rects audit (game-views-mutation-1218ae)", () => {
  it("a box whose top just touches the rect bottom is clear, one pixel higher overlaps", () => {
    const r = rect(0, 40, 100, 40);
    expect(overlap(50, 100, 5, 20, r, 0)).toBe(false);
    expect(overlap(50, 99, 5, 20, r, 0)).toBe(true);
    expect(overlap(50, 100, 5, 20, r, 1)).toBe(true);
  });
  it("slide accepts a spot exactly on the xLo, xHi and maxSlide limits", () => {
    const rs = [rect(100, 0, 20, 100)];
    // left spot x=90, right spot x=130, box halfW 10, gap 0
    expect(slide(105, 50, 10, 10, rs, 1, 0, 80, 500, 1000, 110, 110)).toBe(90);
    expect(slide(115, 50, 10, 10, rs, 1, 0, 0, 140, 1000, 110, 110)).toBe(130);
    expect(slide(105, 50, 10, 10, rs, 1, 0, 0, 500, 20, 110, 110)).toBe(90);
    expect(slide(105, 50, 10, 10, rs, 1, 0, 81, 139, 1000, 110, 110)).toBe(105);
    expect(slide(105, 50, 10, 10, rs, 1, 0, 0, 500, 19, 110, 110)).toBe(105);
  });
  it("drop lands exactly on maxBottom but not below it", () => {
    const rs = [rect(0, 0, 100, 50)];
    // new bottom = 0 + 50 + 0 + h(10) = 60
    expect(drop(50, 20, 5, 10, rs, 1, 0, 60)).toBe(60);
    expect(drop(50, 20, 5, 10, rs, 1, 0, 59)).toBe(20);
  });
  it("easeToward moves at exactly settlePx, and a negative dt never moves backwards", () => {
    expect(easeToward(0, 1, 100, false, 1, 100)).toBeCloseTo(1 - Math.exp(-1) , 5);
    expect(easeToward(0, 10, -100, false, 1, 100)).toBe(0);
    expect(easeToward(0, 10, 0, false, 1, 100)).toBe(0);
  });
});
