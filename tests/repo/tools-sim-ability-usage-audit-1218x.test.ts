import { describe, expect, it } from "vitest";
import { emptyMoves, measure, report } from "../../tools/sim/ability-usage";
import { RACES } from "../../tools/sim/run-match";

describe("ability-usage exact real-run values (audit 1218x)", () => {
  const races = RACES.slice(0, 3);
  const moves = emptyMoves(races);
  const rows = report(measure("arcade", 1, 1, 3, races, moves)).rows;

  it("per-slot casts, hits, damage and verdict for the first three races", () => {
    expect(rows.map((r) => [r.race, r.slot, r.ability, r.casts, r.hits, r.verdict])).toEqual([
      ["curomo", 0, "ice-shock", 65, 56, "ok"],
      ["curomo", 1, "entangling-vines", 18, 16, "ok"],
      ["cyclonius", 0, "tornado", 19, 12, "ok"],
      ["cyclonius", 1, "wind-cone", 257, 160, "overused"],
      ["echo", 0, "entangling-vines", 21, 21, "ok"],
      ["echo", 1, "hurricane", 22, 107, "ok"],
    ]); // SIM_VERSION 186 (day-phase damage live); re-recorded at SIM_VERSION 182 (Guard feint live); was 179 (Easy and Normal walk round rocks), 176 (Resonance Chime live), 169 (Dust Devil live)
    expect(rows.map((r) => Math.round(r.damage * 100) / 100)).toEqual([1584.43, 666.15, 0, 2431.2, 1127.28, 901.51]);
  });

  it("per-race move counters", () => {
    expect([...moves.values()].map((m) => [m.race, m.matches, m.ticks, m.dashes, m.parries, m.guards, m.weather, m.charges])).toEqual([
      ["curomo", 2, 9478, 47, 3, 0, 0, 18],
      ["cyclonius", 2, 10423, 30, 2, 2, 0, 0],
      ["echo", 2, 13303, 50, 5, 58, 0, 22],
    ]);
  });
});
