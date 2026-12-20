import { describe, expect, it } from "vitest";
import { STICK_FLICK_DEADZONE, createStickFlick } from "./stick-flick";

describe("stick-flick mutation audit", () => {
  it("default deadzone is 0.4 and boundary is strict", () => {
    expect(STICK_FLICK_DEADZONE).toBe(0.4);
    const f = createStickFlick();
    expect(f.update(0.4, 0)).toBe(false);
    expect(f.update(0, 0.4)).toBe(false);
    expect(f.update(0.41, 0)).toBe(true);
  });
  it("either axis and either sign trips it", () => {
    expect(createStickFlick().update(-0.9, 0)).toBe(true);
    expect(createStickFlick().update(0, 0.9)).toBe(true);
    expect(createStickFlick().update(0, -0.9)).toBe(true);
  });
  it("fires once, re-arms only inside the deadzone, custom deadzone honoured", () => {
    const f = createStickFlick();
    expect(f.update(1, 0)).toBe(true);
    expect(f.update(1, 0)).toBe(false);
    expect(f.update(0, 1)).toBe(false);
    expect(f.update(0, 0)).toBe(false);
    expect(f.update(1, 0)).toBe(true);
    const g = createStickFlick(0.8);
    expect(g.update(0.5, 0.5)).toBe(false);
    expect(g.update(0.9, 0)).toBe(true);
  });
});
