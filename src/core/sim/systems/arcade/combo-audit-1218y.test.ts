import { describe, expect, it } from "vitest";
import { Q4_ONE } from "../../../data/arcade";
import { characterId } from "../../../data/ids";
import { DEFAULT_SIM_FLAGS } from "../../../flags";
import { now } from "../../clock";
import { EventSink, SimEventKind } from "../../events";
import { createMatch, type MatchSetup } from "../../match";
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, EntityFlag } from "../../state";
import type { SimWorld } from "../../world";
import { addComboDamage, comboHit, endLiveCombos, expireCombos, isCounterHit } from "./combo";
import { skipIntro } from "./round-testkit";

/** Arcade 1v1: entity 0 = team 0, entity 1 = team 1. */
function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId("sindarosa"), xp: 1 }],
    p2: [{ character: characterId("rokcore"), xp: 1 }],
  };
  return skipIntro(createMatch(setup));
}
const GAME_TICK = ARCADE_WORLD_BASE + ArcadeW.gameTick;
const T = (team: number, f: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + f;
const stun = (w: SimWorld, id: number): void => { w.state.arcade[id * ARCADE_E + ArcadeE.stunUntil] = now(w.state) + 50; };

describe("combo audit (mutation survivors)", () => {
  it("stamps comboStart with the current tick on the first hit and clears it when the combo ends", () => {
    const w = duel();
    const s = w.state;
    s.arcade[GAME_TICK] = 123;
    expect(now(s)).toBe(123);
    expect(s.arcade[T(0, ArcadeT.comboStart)]).toBe(0);
    expect(comboHit(w, new EventSink(0), 0, 0, 1)).toBe(1);
    expect(s.arcade[T(0, ArcadeT.comboStart)]).toBe(now(s));
    expect(s.arcade[T(0, ArcadeT.comboHits)]).toBe(1);
    expireCombos(w, new EventSink(0));
    expect(s.arcade[T(0, ArcadeT.comboStart)]).toBe(0);
    expect(s.arcade[T(0, ArcadeT.comboHits)]).toBe(0);
    expect(s.arcade[T(0, ArcadeT.comboDamageQ4)]).toBe(0);
  });
  it("expireCombos keeps a team 1 combo alive while entity 0 (its victim) is stunned, and ends it from source 0 once free", () => {
    const w = duel();
    const s = w.state;
    stun(w, 0);
    s.arcade[T(1, ArcadeT.comboHits)] = 3;
    addComboDamage(s, 1, 2.5);
    const sink = new EventSink(0);
    expireCombos(w, sink);
    expect(sink.events).toHaveLength(0);
    expect(s.arcade[T(1, ArcadeT.comboHits)]).toBe(3);
    s.arcade[0 * ARCADE_E + ArcadeE.stunUntil] = 0;
    expireCombos(w, sink);
    expect(sink.events).toHaveLength(1);
    expect(sink.events[0]).toMatchObject({ kind: SimEventKind.comboEnded, sourceId: 0, team: 1, hits: 3, damage: 2.5 });
    expect(s.arcade[T(1, ArcadeT.comboDamageQ4)]).toBe(0);
    expect(Q4_ONE).toBeGreaterThan(1);
  });
  it("endLiveCombos ends only live combos, and a wiped victim team reports source 0 instead of -1", () => {
    const w = duel();
    const s = w.state;
    s.arcade[T(1, ArcadeT.comboHits)] = 2;
    s.flags[0] = (s.flags[0] ?? 0) & ~EntityFlag.alive;
    const sink = new EventSink(0);
    endLiveCombos(w, sink);
    expect(sink.events).toHaveLength(1);
    expect(sink.events[0]).toMatchObject({ kind: SimEventKind.comboEnded, sourceId: 0, team: 1, hits: 2 });
    expect(s.arcade[T(1, ArcadeT.comboHits)]).toBe(0);
  });
  it("isCounterHit is true for frozen alone and for a super alone, false for neither", () => {
    const w = duel();
    const s = w.state;
    expect(isCounterHit(s, 1)).toBe(false);
    s.flags[1] = (s.flags[1] ?? 0) | EntityFlag.frozen;
    expect(isCounterHit(s, 1)).toBe(true);
    s.flags[1] &= ~EntityFlag.frozen;
    s.arcade[T(1, ArcadeT.superState)] = 1;
    s.owner[0] = 1;
    expect(isCounterHit(s, 1)).toBe(true);
  });
});

describe("combo audit: expiry with a wiped victim team", () => {
  it("expireCombos ends the combo with source 0 (not -1) when the victim team has no active hero", () => {
    const w = duel();
    const s = w.state;
    s.arcade[T(1, ArcadeT.comboHits)] = 4;
    s.flags[0] = (s.flags[0] ?? 0) & ~EntityFlag.alive;
    const sink = new EventSink(0);
    expireCombos(w, sink);
    expect(sink.events).toHaveLength(1);
    expect(sink.events[0]).toMatchObject({ kind: SimEventKind.comboEnded, sourceId: 0, team: 1, hits: 4 });
  });
});
