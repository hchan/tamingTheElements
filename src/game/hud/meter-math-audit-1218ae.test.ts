import { describe, expect, it } from "vitest";
import { METER_BAR, METER_BARS } from "@core/index";
import { METER_PULSE_MS, SEGMENT_GAP, SEGMENT_W, fillPercent, meterBarsOf, meterFlashAlpha, meterLabel, meterLabelY, meterSegments, readyGlow } from "./meter-math";

describe("meter-math audit (game-views-mutation-1218ae)", () => {
  it("readyGlow descends on the second half and wraps each 1200 ms", () => {
    expect(readyGlow(900, false)).toBeCloseTo(0.875);
    expect(readyGlow(1200, false)).toBeCloseTo(0.75);
    expect(readyGlow(1500, false)).toBeCloseTo(0.875);
    expect(readyGlow(1800, false)).toBeCloseTo(1);
    expect(readyGlow(300, false)).toBeCloseTo(0.875);
  });
  it("flash alpha flips exactly at half a pulse and repeats", () => {
    const full = METER_BAR * METER_BARS;
    expect(meterFlashAlpha({ value: full, full: METER_PULSE_MS / 2 - 1 }, false)).toBe(1);
    expect(meterFlashAlpha({ value: full, full: METER_PULSE_MS / 2 }, false)).toBe(0.35);
    expect(meterFlashAlpha({ value: full, full: METER_PULSE_MS - 1 }, false)).toBe(0.35);
    expect(meterFlashAlpha({ value: full, full: METER_PULSE_MS }, false)).toBe(1);
    expect(meterFlashAlpha({ value: full - 1, full: METER_PULSE_MS / 2 }, false)).toBe(1);
  });
  it("bar count floors, caps at METER_BARS, and labels read the bar count or percent", () => {
    expect(meterBarsOf(METER_BAR - 1)).toBe(0);
    expect(meterBarsOf(METER_BAR * 2 + 5)).toBe(2);
    expect(meterBarsOf(METER_BAR * (METER_BARS + 3))).toBe(METER_BARS);
    expect(meterLabel(METER_BAR)).toBe("1");
    expect(meterLabel(METER_BAR * (METER_BARS + 3))).toBe(String(METER_BARS) + " MAX");
    expect(meterLabel(0)).toBe("0%");
  });
  it("fillPercent floors and clamps at both ends", () => {
    expect(fillPercent(99, 100)).toBe(99);
    expect(fillPercent(2, 3)).toBe(66);
    expect(fillPercent(0, 7)).toBe(0);
    expect(fillPercent(7, 7)).toBe(100);
  });
  it("label y clamps to the floor and the chip gap exactly", () => {
    expect(meterLabelY(100, 10, 50, 0)).toBe(50 - 5 - 5);
    expect(meterLabelY(10, 10, 200, 20)).toBe(25);
    expect(meterLabelY(40, 10, 200, 20)).toBe(40);
  });
  it("segment fill rounds down", () => {
    expect(meterSegments(1, 0)[0]?.fill).toBe(0);
    expect(meterSegments(METER_BAR - 1, 0)[0]?.fill).toBe(SEGMENT_W - 1);
  });
  it("segments fill partially in order with full flag only at a whole bar", () => {
    const segs = meterSegments(METER_BAR + METER_BAR / 2, 5);
    expect(segs).toHaveLength(METER_BARS);
    expect(segs.map((s) => s.fill)).toEqual([SEGMENT_W, SEGMENT_W / 2, 0, ...new Array<number>(METER_BARS - 3).fill(0)]);
    expect(segs.map((s) => s.full).slice(0, 3)).toEqual([true, false, false]);
    expect(segs[2]?.x).toBe(5 + 2 * (SEGMENT_W + SEGMENT_GAP));
  });
});
