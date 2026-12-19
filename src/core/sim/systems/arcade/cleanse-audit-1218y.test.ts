import { describe, expect, it } from "vitest";
import { characterId } from "../../../data/ids";
import { DEFAULT_SIM_FLAGS } from "../../../flags";
import { now } from "../../clock";
import { createMatch, type MatchSetup } from "../../match";
import { ARCADE_E, ArcadeE } from "../../state";
import type { SimWorld } from "../../world";
import { cleansableCount } from "./cleanse";
import { skipIntro } from "./round-testkit";

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId("sindarosa"), xp: 1 }],
    p2: [{ character: characterId("rokcore"), xp: 1 }],
  };
  return skipIntro(createMatch(setup));
}

describe("cleansableCount audit (mutation survivors)", () => {
  it("counts a root or trap slow only while its end tick is strictly in the future", () => {
    const w = duel();
    const s = w.state;
    const g = now(s);
    expect(cleansableCount(w, 0)).toBe(0);
    s.arcade[0 * ARCADE_E + ArcadeE.rootUntil] = g;
    expect(cleansableCount(w, 0)).toBe(0);
    s.arcade[0 * ARCADE_E + ArcadeE.rootUntil] = g + 1;
    expect(cleansableCount(w, 0)).toBe(1);
    s.arcade[0 * ARCADE_E + ArcadeE.trapSlowUntil] = g;
    expect(cleansableCount(w, 0)).toBe(1);
    s.arcade[0 * ARCADE_E + ArcadeE.trapSlowUntil] = g + 1;
    expect(cleansableCount(w, 0)).toBe(2);
    s.arcade[0 * ARCADE_E + ArcadeE.rootUntil] = 0;
    expect(cleansableCount(w, 0)).toBe(1);
  });
});
