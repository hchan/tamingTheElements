import { describe, expect, it } from "vitest";
import { emptyMoves, measure, report } from "../../tools/sim/ability-usage";
import { RACES } from "../../tools/sim/run-match";

describe("ability-usage exact real-run values (audit 1218x)", () => {
  const races = RACES.slice(0, 3);
  const moves = emptyMoves(races);
  const rows = report(measure("arcade", 1, 1, 3, races, moves)).rows;

  it("per-slot casts, hits, damage and verdict for the first three races", () => {
    expect(rows.map((r) => [r.race, r.slot, r.ability, r.casts, r.hits, r.verdict])).toEqual([
      ["curomo", 0, "ice-shock", 73, 69, "ok"],
      ["curomo", 1, "entangling-vines", 20, 16, "ok"],
      ["cyclonius", 0, "tornado", 14, 8, "ok"],
      ["cyclonius", 1, "wind-cone", 171, 134, "overused"],
      ["echo", 0, "entangling-vines", 24, 23, "ok"],
      ["echo", 1, "hurricane", 27, 121, "ok"],
    ]); // re-recorded at SIM_VERSION 176 (Resonance Chime live); was 169 (Dust Devil live)
    expect(rows.map((r) => Math.round(r.damage * 100) / 100)).toEqual([1886.87, 648.1, 0, 2052.63, 1214.4, 1053.48]);
  });

  it("per-race move counters", () => {
    expect([...moves.values()].map((m) => [m.race, m.matches, m.ticks, m.dashes, m.parries, m.guards, m.weather, m.charges])).toEqual([
      ["curomo", 2, 10589, 44, 6, 2, 0, 19],
      ["cyclonius", 2, 7969, 17, 0, 0, 0, 0],
      ["echo", 2, 12868, 67, 1, 2, 0, 29],
    ]);
  });
});
