import { describe, expect, it } from "vitest";
import { emptyMoves, measure, report } from "../../tools/sim/ability-usage";
import { RACES } from "../../tools/sim/run-match";

describe("ability-usage exact real-run values (audit 1218x)", () => {
  const races = RACES.slice(0, 3);
  const moves = emptyMoves(races);
  const rows = report(measure("arcade", 1, 1, 3, races, moves)).rows;

  it("per-slot casts, hits, damage and verdict for the first three races", () => {
    expect(rows.map((r) => [r.race, r.slot, r.ability, r.casts, r.hits, r.verdict])).toEqual([
      ["curomo", 0, "ice-shock", 45, 34, "ok"],
      ["curomo", 1, "entangling-vines", 15, 11, "ok"],
      ["cyclonius", 0, "tornado", 12, 9, "ok"],
      ["cyclonius", 1, "wind-cone", 154, 113, "overused"],
      ["echo", 0, "entangling-vines", 14, 14, "ok"],
      ["echo", 1, "hurricane", 16, 76, "ok"],
    ]); // SIM_VERSION 189 (the computer opponent uses its moves and holds shots that cannot hit); SIM_VERSION 186 (day-phase damage live); re-recorded at SIM_VERSION 182 (Guard feint live); was 179 (Easy and Normal walk round rocks), 176 (Resonance Chime live), 169 (Dust Devil live)
    expect(rows.map((r) => Math.round(r.damage * 100) / 100)).toEqual([972.15, 454.9, 0, 1735.39, 757.68, 690.53]);
  });

  it("per-race move counters", () => {
    expect([...moves.values()].map((m) => [m.race, m.matches, m.ticks, m.dashes, m.parries, m.guards, m.weather, m.charges])).toEqual([
      ["curomo", 2, 8484, 32, 6, 0, 0, 12],
      ["cyclonius", 2, 6888, 18, 0, 0, 0, 0],
      ["echo", 2, 8546, 39, 4, 0, 0, 19],
    ]);
  });
});
