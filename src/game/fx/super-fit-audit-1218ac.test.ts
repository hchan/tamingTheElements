import { describe, expect, it } from "vitest";
import { fitInBox } from "./super-fit";

describe("super-fit mutation audit", () => {
  it("longer side equals the box, aspect kept", () => {
    expect(fitInBox(200, 100, 50)).toEqual({ w: 50, h: 25 });
    expect(fitInBox(100, 200, 50)).toEqual({ w: 25, h: 50 });
    expect(fitInBox(80, 80, 40)).toEqual({ w: 40, h: 40 });
  });
  it("invalid frames give the square box", () => {
    expect(fitInBox(0, 100, 30)).toEqual({ w: 30, h: 30 });
    expect(fitInBox(100, 0, 30)).toEqual({ w: 30, h: 30 });
    expect(fitInBox(-5, 100, 30)).toEqual({ w: 30, h: 30 });
    expect(fitInBox(100, -5, 30)).toEqual({ w: 30, h: 30 });
    expect(fitInBox(NaN, 100, 30)).toEqual({ w: 30, h: 30 });
    expect(fitInBox(Infinity, 100, 30)).toEqual({ w: 30, h: 30 });
    expect(fitInBox(100, Infinity, 30)).toEqual({ w: 30, h: 30 });
  });
});
