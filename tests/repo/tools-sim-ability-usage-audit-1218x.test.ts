import { describe, expect, it } from "vitest";
import { emptyMoves, measure, report } from "../../tools/sim/ability-usage";
import { RACES } from "../../tools/sim/run-match";

describe("ability-usage exact real-run values (audit 1218x)", () => {
  const races = RACES.slice(0, 3);
  const moves = emptyMoves(races);
  const rows = report(measure("arcade", 1, 1, 3, races, moves)).rows;

  it("per-slot casts, hits, damage and verdict for the first three races", () => {
    expect(rows.map((r) => [r.race, r.slot, r.ability, r.casts, r.hits, r.verdict])).toEqual([
      ["curomo", 0, "ice-shock", 56, 53, "ok"],
      ["curomo", 1, "entangling-vines", 16, 11, "ok"],
      ["cyclonius", 0, "tornado", 15, 11, "ok"],
      ["cyclonius", 1, "wind-cone", 185, 145, "overused"],
      ["echo", 0, "entangling-vines", 19, 19, "ok"],
      ["echo", 1, "hurricane", 21, 113, "ok"],
    ]); // re-recorded at SIM_VERSION 169 (Dust Devil live)
    expect(rows.map((r) => Math.round(r.damage * 100) / 100)).toEqual([1449.34, 443.01, 0, 2216.66, 1003.2, 898.33]);
  });

  it("per-race move counters", () => {
    expect([...moves.values()].map((m) => [m.race, m.matches, m.ticks, m.dashes, m.parries, m.guards, m.weather, m.charges])).toEqual([
      ["curomo", 2, 8153, 32, 6, 0, 0, 13],
      ["cyclonius", 2, 8227, 28, 1, 1, 0, 0],
      ["echo", 2, 10690, 48, 6, 2, 0, 20],
    ]);
  });
});
