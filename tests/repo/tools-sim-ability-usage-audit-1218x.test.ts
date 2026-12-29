import { describe, expect, it } from "vitest";
import { emptyMoves, measure, report } from "../../tools/sim/ability-usage";
import { RACES } from "../../tools/sim/run-match";

describe("ability-usage exact real-run values (audit 1218x)", () => {
  const races = RACES.slice(0, 3);
  const moves = emptyMoves(races);
  const rows = report(measure("arcade", 1, 1, 3, races, moves)).rows;

  it("per-slot casts, hits, damage and verdict for the first three races", () => {
    expect(rows.map((r) => [r.race, r.slot, r.ability, r.casts, r.hits, r.verdict])).toEqual([
      ["curomo", 0, "ice-shock", 69, 64, "ok"],
      ["curomo", 1, "entangling-vines", 19, 16, "ok"],
      ["cyclonius", 0, "tornado", 14, 7, "ok"],
      ["cyclonius", 1, "wind-cone", 162, 121, "overused"],
      ["echo", 0, "entangling-vines", 18, 18, "ok"],
      ["echo", 1, "hurricane", 21, 109, "ok"],
    ]); // SIM_VERSION 193 (a run goes round earth-stage rocks, run-stops-at-earth-rocks-1229); SIM_VERSION 192 (Run boost and stun break live, run-boost-and-stun-break-1227); SIM_VERSION 191 (effects-add-up-and-partners-aim-1228); SIM_VERSION 189 (the computer opponent uses its moves and holds shots that cannot hit); SIM_VERSION 186 (day-phase damage live); re-recorded at SIM_VERSION 182 (Guard feint live); was 179 (Easy and Normal walk round rocks), 176 (Resonance Chime live), 169 (Dust Devil live)
    expect(rows.map((r) => Math.round(r.damage * 100) / 100)).toEqual([1799.37, 670.66, 0, 1852.58, 966.24, 931.6]);
  });

  it("per-race move counters", () => {
    expect([...moves.values()].map((m) => [m.race, m.matches, m.ticks, m.dashes, m.parries, m.guards, m.weather, m.charges])).toEqual([
      ["curomo", 2, 10138, 42, 2, 0, 0, 16],
      ["cyclonius", 2, 7303, 19, 1, 1, 0, 0],
      ["echo", 2, 9753, 61, 5, 0, 0, 21],
    ]);
  });
});
