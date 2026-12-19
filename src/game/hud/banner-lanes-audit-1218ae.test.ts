import { describe, expect, it } from "vitest";
import { BAND_KEY, BANNER_KEY, CUT_KEY, LaneWait, centreBusy, cutUp } from "./banner-lanes";

const reg = (o: Record<string, unknown>) => ({ get: (k: string) => o[k] });

describe("banner-lanes audit (game-views-mutation-1218ae)", () => {
  it("flags count only when exactly true; false and truthy non-booleans do not", () => {
    expect(cutUp(reg({ [CUT_KEY]: false }))).toBe(false);
    expect(cutUp(reg({ [CUT_KEY]: 1 }))).toBe(false);
    expect(cutUp(undefined)).toBe(false);
    expect(centreBusy(reg({ [BANNER_KEY]: false }))).toBe(false);
    expect(centreBusy(reg({ [BANNER_KEY]: "yes" }))).toBe(false);
    expect(centreBusy(undefined)).toBe(false);
  });
  it("the band key never makes the centre busy and keys stay distinct", () => {
    expect(centreBusy(reg({ [BAND_KEY]: true }))).toBe(false);
    expect(new Set([CUT_KEY, BANNER_KEY, BAND_KEY]).size).toBe(3);
    expect(centreBusy(reg({ [CUT_KEY]: true, [BANNER_KEY]: true }))).toBe(true);
  });
  it("a call with an exhausted wait is released even while busy, and an idle call does not spend wait", () => {
    const w = new LaneWait();
    w.hold(false, 50, 5);
    expect(w.hold(true, 5, 5)).toBe(true);
    expect(w.hold(true, 0, 5)).toBe(false);
  });
});
