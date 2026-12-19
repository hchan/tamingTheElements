import { describe, expect, it } from "vitest";
import { funBands, funReport, raceWinRates } from "../../tools/sim/fun-report";

describe("fun-report exact arcade 1v1 sample (audit 1218x)", () => {
  const r = funReport({ ruleset: "arcade", teamSize: 1, aiLevel: 3, seeds: 2, seed: 1, level: 1, all: false } as never);

  it("overall counters", () => {
    const o = r.overall;
    expect([r.pairs.length, o.matches, o.rounds, o.perfects, o.supers, o.dashes]).toEqual([12, 24, 63, 5, 200, 636]);
    expect([o.guards, o.parries, o.dodges, o.clashes, o.weathers, o.trapsPlaced, o.tags]).toEqual([303, 147, 114, 608, 44, 213, 0]);
    expect([o.stalemateRate, o.timeoutRate, o.timeOverRate, o.maxComboHits, o.medianComboHits]).toEqual([0, 0, 0, 12, 1]);
  });

  it("timing metrics", () => {
    expect(r.overall.medianSeconds).toBeCloseTo(107.28, 2);
    expect(r.overall.medianRoundSeconds).toBeCloseTo(32.96, 2);
    expect(r.overall.medianFirstHitSeconds).toBeCloseTo(1.48, 2);
    expect(r.overall.hitsPerMinute).toBeCloseTo(66.587, 3);
  });

  it("per-race win rates", () => {
    expect(raceWinRates(r)).toEqual({ curomo: 0.25, cyclonius: 0.5, echo: 0.75, fiara: 0.25, ishimi: 1, lavax: 0, morblass: 0.5, pax: 0.75, rokcore: 0.5, sindarosa: 0.5, treenoc: 0.25, wispera: 0.75 });
  });

  it("band limits and verdicts", () => {
    expect(funBands(r).map((b) => [b.metric, b.min, b.max, b.ok])).toEqual([
      ["round median s", 25, 60, true], ["time-over rate", 0, 0.15, true], ["stalemate rate", 0, 0, true],
      ["first hit median s", 0, 4, true], ["combo median hits", 2, 4, false], ["combo p90 hits", 0, 8, true],
    ]);
  });
});
