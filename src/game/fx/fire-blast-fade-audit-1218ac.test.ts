import { describe, expect, it } from "vitest";
import { FADE_FLOOR, fireBlastFxStrength, impactFade, trailFade } from "./fire-blast-fade";

describe("fire-blast-fade mutation audit", () => {
  it("strength clamps to [floor,1], scales per mille, defaults to 1", () => {
    expect(FADE_FLOOR).toBe(0.35);
    expect(fireBlastFxStrength(undefined)).toBe(1);
    expect(fireBlastFxStrength(NaN)).toBe(1);
    expect(fireBlastFxStrength(Infinity)).toBe(1);
    expect(fireBlastFxStrength(500)).toBe(0.5);
    expect(fireBlastFxStrength(350)).toBe(0.35);
    expect(fireBlastFxStrength(100)).toBe(0.35);
    expect(fireBlastFxStrength(1000)).toBe(1);
    expect(fireBlastFxStrength(2000)).toBe(1);
  });
  it("trail and impact looks are exact linear maps", () => {
    expect(trailFade(1)).toEqual({ alpha: 1, size: 1 });
    expect(trailFade(0.5)).toEqual({ alpha: 0.5, size: 0.8 });
    expect(impactFade(0)).toEqual({ count: 0.4, size: 0.6, alpha: 0 });
    expect(impactFade(0.5)).toEqual({ count: 0.7, size: 0.8, alpha: 0.5 });
  });
});
