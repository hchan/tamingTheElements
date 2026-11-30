import { describe, expect, it } from "vitest";
import { collapseHistory, formatHistory, padDigit } from "./input-history";

describe("input history", () => {
  it("maps dir8 to numpad digits, mirrored when facing left", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((d) => padDigit(d))).toEqual([6, 9, 8, 7, 4, 1, 2, 3]);
    expect(padDigit(0, -1)).toBe(4);
    expect(padDigit(4, -1)).toBe(6);
    expect(padDigit(7, -1)).toBe(1);
    expect(padDigit(6, -1)).toBe(2);
    expect(padDigit(-1)).toBe(5);
  });

  it("collapses runs and formats a quarter-circle forward", () => {
    const e = collapseHistory([6, 6, 7, 7, 7, 0, -1, -1]);
    expect(e).toEqual([
      { pad: 2, ticks: 2 },
      { pad: 3, ticks: 3 },
      { pad: 6, ticks: 1 },
      { pad: 5, ticks: 2 },
    ]);
    expect(formatHistory(e, { skipNeutral: true })).toBe("2 3 6");
    expect(formatHistory(e, { arrows: true })).toBe("↓ ↘ → •");
  });

  it("a left-facing quarter-circle reads as the same digits", () => {
    expect(formatHistory(collapseHistory([6, 5, 4], -1))).toBe("2 3 6");
  });
});
