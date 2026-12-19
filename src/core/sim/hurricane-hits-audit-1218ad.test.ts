import { describe, expect, it } from "vitest";
import { ABILITIES_B } from "../data/abilities-b";
import { characterId } from "../data/ids";
import { DEFAULT_SIM_FLAGS } from "../flags";
import { now } from "./clock";
import { Cmd } from "./commands";
import { SimEventKind } from "./events";
import { createMatch, type MatchSetup } from "./match";
import { ARCADE_WORLD_BASE, ArcadeW, World } from "./state";
import { step } from "./step";
import { skipIntro } from "./systems/arcade/round-testkit";

const FREEZE_UNTIL = ARCADE_WORLD_BASE + ArcadeW.freezeUntil;

function hurricane(at: number): { hits: [number, number][] } {
  const duel: MatchSetup = {
    simVersion: 3, seed: 0xa1c, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 2, difficulty: 1,
    p1: [{ character: characterId("echo"), xp: 1 }],
    p2: [{ character: characterId("pax"), xp: 1 }],
  };
  const w = skipIntro(createMatch(duel));
  const s = w.state;
  s.x[0] = 500; s.y[0] = 300; s.dir[0] = 0;
  const hits: [number, number][] = [];
  for (let t = 0; t < 120; t++) {
    if (t === at) s.arcade[FREEZE_UNTIL] = (s.world[World.tick] ?? 0) + 7;
    s.x[1] = 580; s.y[1] = 300;
    const tick = s.world[World.tick] ?? 0;
    const game = now(s);
    for (const e of step(w, [Cmd.secondary, 0])) if (e.kind === SimEventKind.hitConfirmed) hits.push([tick, game]);
  }
  return { hits };
}

describe("hurricane hit schedule on the game clock (audit 1218ad)", () => {
  it("interval is 25 and a freeze injected at tick 3, 5 or 9 shifts only the world tick", () => {
    expect(ABILITIES_B.find((d) => d.id === "hurricane")?.damageIntervalTicks).toBe(25);
    expect(hurricane(3).hits).toEqual([[1, 1], [35, 27], [65, 53], [95, 79]]);
    expect(hurricane(5).hits).toEqual([[1, 1], [37, 27], [67, 53], [97, 79]]);
    expect(hurricane(9).hits).toEqual([[1, 1], [38, 27], [68, 53], [98, 79]]);
  });
});
