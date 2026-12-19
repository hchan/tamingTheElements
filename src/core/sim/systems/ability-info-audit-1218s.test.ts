import { describe, expect, it } from "vitest";
import { ALL_ABILITIES } from "../../data/abilities-all";
import { CHARACTERS } from "../../data/characters";
import { characterId } from "../../data/ids";
import { DEFAULT_SIM_FLAGS } from "../../flags";
import { createMatch } from "../match";
import { countIdx } from "../state";
import { abilitySlot, releaseCount, CAPTURE_SLOT } from "./ability-info";

const defIdx = (id: string): number => ALL_ABILITIES.findIndex((d) => d.id === id);
const mk = () => createMatch({ simVersion: 26, seed: 1, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1, p1: [{ character: characterId("treenoc"), xp: 1 }], p2: [{ character: characterId("pax"), xp: 1 }] }).state;

describe("ability-info audit 1218s", () => {
  it("releaseCount on the team-1 holder hits its own slot, not entity 0", () => {
    const s = mk();
    const a = CHARACTERS.find((c) => c.id === "pax")?.abilities[1] ?? "";
    s.abil[countIdx(1, 1)] = 4;
    s.abil[countIdx(0, 1)] = 4;
    releaseCount(s, 1, defIdx(a));
    expect([s.abil[countIdx(1, 1)], s.abil[countIdx(0, 1)], s.abil[countIdx(1, 0)]]).toEqual([3, 4, 0]);
  });

  it("abilitySlot resolves the second slot of the enemy and never reports slot 2 for a real ability", () => {
    const s = mk();
    const c = CHARACTERS.find((x) => x.id === "pax");
    expect(abilitySlot(s, 1, defIdx(c?.abilities[1] ?? ""))).toBe(1);
    expect(abilitySlot(s, 1, defIdx(c?.abilities[0] ?? ""))).toBe(0);
    expect(CAPTURE_SLOT).toBe(2);
  });

  it("releaseCount may drive a count below zero (legacy decrement is unguarded)", () => {
    const s = mk();
    const a = CHARACTERS.find((c) => c.id === "treenoc")?.abilities[0] ?? "";
    releaseCount(s, 0, defIdx(a));
    expect(s.abil[countIdx(0, 0)]).toBe(-1);
  });
});
