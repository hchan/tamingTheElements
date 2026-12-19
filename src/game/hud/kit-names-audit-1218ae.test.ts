import { describe, expect, it } from "vitest";
import { TRAP_DESCRIPTIONS, TRAP_NAMES } from "@core/index";
import { abilityShortOfSprite, trapNameOfElement, trapShortOfElement, trapTextOfElement } from "./kit-names";

describe("kit-names audit (game-views-mutation-1218ae)", () => {
  it("trapTextOfElement returns the exact description, undefined for none, unknown and missing kinds", () => {
    for (const k of [1, 2, 3, 4]) expect(trapTextOfElement(k)).toBe(TRAP_DESCRIPTIONS[k]);
    expect(trapTextOfElement(undefined)).toBeUndefined();
    expect(trapTextOfElement(0)).toBeUndefined();
    expect(trapTextOfElement(99)).toBeUndefined();
  });
  it("trap names are exact, fall back to Trap, and only the Fire Bomb is shortened", () => {
    for (const k of [1, 2, 3, 4]) expect(trapNameOfElement(k)).toBe(TRAP_NAMES[k]);
    expect(trapNameOfElement(undefined)).toBe("Trap");
    expect(trapNameOfElement(0)).toBe("Trap");
    expect(trapShortOfElement(2)).toBe(TRAP_NAMES[2]);
    expect(trapShortOfElement(undefined)).toBe("Trap");
  });
  it("an empty or unknown sprite has no short name", () => {
    expect(abilityShortOfSprite("")).toBeUndefined();
    expect(abilityShortOfSprite("no-such-sprite")).toBeUndefined();
  });
});
