import { describe, expect, it } from "vitest";
import { emptyMoves, measure, report } from "../../tools/sim/ability-usage";
import { RACES } from "../../tools/sim/run-match";

describe("ability-usage exact real-run values (audit 1218x)", () => {
  const races = RACES.slice(0, 3);
  const moves = emptyMoves(races);
  const rows = report(measure("arcade", 1, 1, 3, races, moves)).rows;

  it("per-slot casts, hits, damage and verdict for the first three races", () => {
    expect(rows.map((r) => [r.race, r.slot, r.ability, r.casts, r.hits, r.verdict])).toEqual([
      ["curomo", 0, "ice-shock", 64, 60, "ok"],
      ["curomo", 1, "entangling-vines", 19, 13, "ok"],
      ["cyclonius", 0, "tornado", 16, 12, "ok"],
      ["cyclonius", 1, "wind-cone", 200, 153, "overused"],
      ["echo", 0, "entangling-vines", 17, 16, "ok"],
      ["echo", 1, "hurricane", 20, 96, "ok"],
    ]);
    expect(rows.map((r) => Math.round(r.damage * 100) / 100)).toEqual([1638.03, 525.04, 0, 2339.3, 844.8, 822.39]);
  });

  it("per-race move counters", () => {
    expect([...moves.values()].map((m) => [m.race, m.matches, m.ticks, m.dashes, m.parries, m.guards, m.weather, m.charges])).toEqual([
      ["curomo", 2, 9890, 35, 7, 0, 0, 12],
      ["cyclonius", 2, 8681, 21, 1, 0, 0, 0],
      ["echo", 2, 9407, 40, 0, 6, 0, 20],
    ]);
  });
});
