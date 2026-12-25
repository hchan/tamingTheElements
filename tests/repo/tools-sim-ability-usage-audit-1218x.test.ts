import { describe, expect, it } from "vitest";
import { emptyMoves, measure, report } from "../../tools/sim/ability-usage";
import { RACES } from "../../tools/sim/run-match";

describe("ability-usage exact real-run values (audit 1218x)", () => {
  const races = RACES.slice(0, 3);
  const moves = emptyMoves(races);
  const rows = report(measure("arcade", 1, 1, 3, races, moves)).rows;

  it("per-slot casts, hits, damage and verdict for the first three races", () => {
    expect(rows.map((r) => [r.race, r.slot, r.ability, r.casts, r.hits, r.verdict])).toEqual([
      ["curomo", 0, "ice-shock", 38, 35, "ok"],
      ["curomo", 1, "entangling-vines", 14, 12, "ok"],
      ["cyclonius", 0, "tornado", 21, 14, "ok"],
      ["cyclonius", 1, "wind-cone", 282, 165, "overused"],
      ["echo", 0, "entangling-vines", 17, 17, "ok"],
      ["echo", 1, "hurricane", 19, 92, "ok"],
    ]); // re-recorded at SIM_VERSION 179 (Easy and Normal walk round rocks); was 176 (Resonance Chime live), 169 (Dust Devil live)
    expect(rows.map((r) => Math.round(r.damage * 100) / 100)).toEqual([954.38, 488.13, 0, 2510.99, 897.6, 776.92]);
  });

  it("per-race move counters", () => {
    expect([...moves.values()].map((m) => [m.race, m.matches, m.ticks, m.dashes, m.parries, m.guards, m.weather, m.charges])).toEqual([
      ["curomo", 2, 7614, 37, 3, 0, 0, 12],
      ["cyclonius", 2, 10579, 24, 1, 0, 0, 0],
      ["echo", 2, 11823, 42, 9, 68, 0, 20],
    ]);
  });
});
