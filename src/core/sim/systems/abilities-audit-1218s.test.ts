import { describe, expect, it } from "vitest";
import { characterId } from "../../data/ids";
import { DEFAULT_SIM_FLAGS } from "../../flags";
import { createMatch } from "../match";
import { DIR8_Y } from "../../math/dir8";
import { RoundPhase } from "../../data/arcade";
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, World as W, EntityFlag, cooldownIdx } from "../state";
import { flagBit } from "../../flags";
import { StatusField, StatusId, statusBase } from "./status";
import { EventSink } from "../events";
import { castSelf, castSelfAs } from "./abilities";
import { ABILITY_DEFS } from "./projectile";

const mk = (a: string, b: string, arcade = false) =>
  createMatch({ simVersion: 26, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1, p1: [{ character: characterId(a), xp: 0 }], p2: [{ character: characterId(b), xp: 0 }] });
const cdOf = (id: string): number => (ABILITY_DEFS.find((d) => d.id === id)?.cooldownTicks ?? -1) + 1;

describe("systems/abilities audit 1218s", () => {
  it("castSelfAs books the cooldown on the explicit caster, not entity 0", () => {
    const w = mk("treenoc", "pax");
    castSelfAs(w, new EventSink(100), 1, 1, 0, 100);
    expect(w.state.abil[cooldownIdx(1, 0)]).toBe(100 + cdOf("adrenaline"));
    expect(w.state.abil[cooldownIdx(0, 0)]).toBe(0);
  });

  it("books slot 1 for a secondary self buff (lavax Fire Dance)", () => {
    const w = mk("lavax", "dummy");
    castSelf(w, new EventSink(10), 0, 1, 10);
    expect(w.state.abil[cooldownIdx(0, 1)]).toBe(10 + cdOf("fire-dance"));
    expect(w.state.abil[cooldownIdx(0, 0)]).toBe(0);
  });

  it("ignores non-self abilities and an invalid caster", () => {
    const w = mk("treenoc", "dummy");
    castSelf(w, new EventSink(5), 0, 0, 5);
    castSelfAs(w, new EventSink(5), 0, -1, 0, 5);
    expect(Array.from(w.state.abil).every((v) => v === 0)).toBe(true);
  });

  it("cooldown boundary: tick equal to the deadline casts, one below does not", () => {
    const w = mk("pax", "dummy");
    w.state.abil[cooldownIdx(0, 0)] = 50;
    castSelf(w, new EventSink(49), 0, 0, 49);
    expect(w.state.abil[cooldownIdx(0, 0)]).toBe(50);
    castSelf(w, new EventSink(50), 0, 0, 50);
    expect(w.state.abil[cooldownIdx(0, 0)]).toBe(50 + cdOf("adrenaline"));
  });

  it("a buff that finds no free status slot books no cooldown", () => {
    const w = mk("pax", "dummy");
    w.state.status.fill(1);
    castSelf(w, new EventSink(1), 0, 0, 1);
    expect(w.state.abil[cooldownIdx(0, 0)]).toBe(0);
  });

  it("heal books its cooldown and raises hp", () => {
    const w = mk("fiara", "dummy");
    w.state.maxHp[0] = 200;
    w.state.hp[0] = 10;
    castSelf(w, new EventSink(7), 0, 0, 7);
    expect(w.state.hp[0]).toBeGreaterThan(10);
    expect(w.state.abil[cooldownIdx(0, 0)]).toBe(7 + cdOf("fire-heal"));
  });

  it("lunge-only buff (zephra skitter): hops backward and books in Arcade", () => {
    const a = mk("zephra", "dummy", true);
    a.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.fight;
    a.state.dir[0] = 1;
    castSelf(a, new EventSink(3), 0, 1, 3);
    expect(a.state.abil[cooldownIdx(0, 1)]).toBe(3 + cdOf("skitter"));
    expect(a.state.arcade[0 * ARCADE_E + ArcadeE.kbVx]).toBe(-16 * 17);
    expect(a.state.arcade[0 * ARCADE_E + ArcadeE.kbVy]).toBe((DIR8_Y[5] ?? 0) * 16 * 17);
  });

  const fight = (): ReturnType<typeof mk> => {
    const w = mk("zephra", "dummy", true);
    w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.fight;
    return w;
  };

  it("Arcade stun, silence and frozen each block a self cast; the control case casts", () => {
    const ok = fight();
    castSelf(ok, new EventSink(2), 0, 1, 2);
    expect(ok.state.abil[cooldownIdx(0, 1)]).toBe(2 + cdOf("skitter"));
    const stun = fight();
    stun.state.arcade[ArcadeE.stunUntil] = 500;
    castSelf(stun, new EventSink(2), 0, 1, 2);
    expect(stun.state.abil[cooldownIdx(0, 1)]).toBe(0);
    const sil = fight();
    sil.state.world[W.flags] = (sil.state.world[W.flags] ?? 0) | flagBit("withCrowdControl");
    sil.state.status[statusBase(0, 0) + StatusField.id] = StatusId.silenced;
    castSelf(sil, new EventSink(2), 0, 1, 2);
    expect(sil.state.abil[cooldownIdx(0, 1)]).toBe(0);
    const fr = fight();
    fr.state.flags[0] = (fr.state.flags[0] ?? 0) | EntityFlag.frozen;
    castSelf(fr, new EventSink(2), 0, 1, 2);
    expect(fr.state.abil[cooldownIdx(0, 1)]).toBe(0);
  });

  it("an Arcade cast marks exactly its own slot press as used", () => {
    const w = fight();
    castSelf(w, new EventSink(2), 0, 1, 2);
    expect(w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed]).toBe(2);
    expect(w.state.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.pressUsed]).toBe(0);
  });
});
