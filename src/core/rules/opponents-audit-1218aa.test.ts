import { describe, expect, it } from "vitest";
import { seedSfc32 } from "../rng/seed";
import { DUMMY_NAME, LAST_BOSS_NAME, OPPONENT_POOL, pickOpponents, portalOpponent, practiceOpponent } from "./opponents";

describe("opponents audit 1218aa", () => {
  it("pool has 12 names in legacy order, no boss or dummy", () => {
    expect(OPPONENT_POOL.length).toBe(12);
    expect(OPPONENT_POOL[0]).toBe("Cyclonius");
    expect(OPPONENT_POOL[11]).toBe("Treenoc");
    expect(OPPONENT_POOL).not.toContain(DUMMY_NAME);
    expect(OPPONENT_POOL).not.toContain(LAST_BOSS_NAME);
  });
  it("pickOpponents ids/xp come from heroes and names from the stream in order", () => {
    const heroes = [{ id: "a", experience: 3 }, { id: "b", experience: 9 }];
    const ref = seedSfc32(11, "meta");
    const expected = heroes.map(() => OPPONENT_POOL[ref.int(OPPONENT_POOL.length)]);
    const out = pickOpponents(heroes, seedSfc32(11, "meta"));
    expect(out.map((o) => o.id)).toEqual(["aopponent", "bopponent"]);
    expect(out.map((o) => o.experience)).toEqual([3, 9]);
    expect(out.map((o) => o.characterName)).toEqual(expected);
  });
  it("pickOpponents honours a custom pool and is empty for no heroes", () => {
    expect(pickOpponents([{ id: "x", experience: 1 }], seedSfc32(1, "meta"), ["Only"])[0]?.characterName).toBe("Only");
    expect(pickOpponents([], seedSfc32(1, "meta"))).toEqual([]);
  });
  it("practiceOpponent is a dummy at first hero xp; throws with none", () => {
    expect(practiceOpponent([{ id: "a", experience: 7 }, { id: "b", experience: 1 }])).toEqual({ id: "Dummy", experience: 7, characterName: "Dummy" });
    expect(() => practiceOpponent([])).toThrow(RangeError);
  });
  it("portalOpponent is the boss at the chapter 4 cap of 100", () => {
    expect(portalOpponent()).toEqual({ id: "Eternal Void", experience: 100, characterName: "Eternal Void" });
  });
});
