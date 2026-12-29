import { describe, expect, it } from "vitest";
import { funBands, funReport, raceWinRates } from "../../tools/sim/fun-report";

describe("fun-report exact arcade 1v1 sample (audit 1218x)", () => {
  const r = funReport({ ruleset: "arcade", teamSize: 1, aiLevel: 3, seeds: 2, seed: 1, level: 1, all: false } as never);

  it("overall counters", () => {
    const o = r.overall;
    expect([r.pairs.length, o.matches, o.rounds, o.perfects, o.supers, o.dashes]).toEqual([12, 24, 55, 3, 169, 544]); // SIM_VERSION 192 (Run boost and stun break live, run-boost-and-stun-break-1227), was 12, 24, 60, 5, 182, 471; SIM_VERSION 191 (effects-add-up-and-partners-aim-1228), was 59, 5, 179, 455; SIM_VERSION 190 (the sky no longer acts under a called weather), was 58, 5, 174, 446; SIM_VERSION 189 (the computer opponent uses its moves), was 6 perfects, 186, 482; SIM_VERSION 186 (day-phase damage live), was 62, 7, 195, 510; SIM_VERSION 185 with the Treenoc life buff, was 194, 504; SIM_VERSION 185 (stand-still rules live), was 60, 2, 188, 454; SIM_VERSION 184 (Mote Swarm live), dashes was 506; SIM_VERSION 182 (Guard feint live), was 58, 5, 177, 508; SIM_VERSION 181 (Orbs live), was 62, 6, 197, 584; re-recorded at SIM_VERSION 179 (Easy and Normal walk round rocks), was 62, 5, 200, 586; at 177 (Stone Husk live), was 64, 5, 209, 605; SIM_VERSION 176 (Resonance Chime live), was 205, 597; SIM_VERSION 175 (Gnarlroot live); was 63, 5, 204, 652; was supers 203, dashes 632 before SIM_VERSION 169 (Dust Devil live)
    expect([o.guards, o.parries, o.dodges, o.clashes, o.weathers, o.trapsPlaced, o.tags]).toEqual([375, 120, 121, 550, 32, 193, 0]); // SIM_VERSION 192 (Run boost and stun break live, run-boost-and-stun-break-1227), was 319, 153, 85, 541, 36, 198, 0; SIM_VERSION 191 (effects-add-up-and-partners-aim-1228), was 293, 163, 94, 545, 36, 192; SIM_VERSION 190 (the sky no longer acts under a called weather), was 313, 157, 96, 543, 35, 189; SIM_VERSION 189 (the computer opponent uses its moves), was 321, 161, 109, 705, 39, 203; SIM_VERSION 186, was 281, 191, 105, 719, 43, 221; SIM_VERSION 185 with the Treenoc life buff, was 103 dodges, 42 weathers; SIM_VERSION 185 (stand-still rules live), was 274, 137, 110, 479, 38, 206; SIM_VERSION 184 (Mote Swarm live), was 274, 137, 124, 479, 36, 201; SIM_VERSION 182, was 275, 129, 124, 472, 37, 200; SIM_VERSION 181, was 192, 119, 127, 481, 45, 225; re-recorded at SIM_VERSION 179, was 185, 123, 129, 475, 42, 227; at 177, was 263, 139, 128, 562, 42, 225; at 176, was 264, 148, 129, 563, 39, 214; at 175, was 265, 143, 130, 563, 43, 218; re-recorded at SIM_VERSION 169; // was 303, 147, 114, 608, 44, 213 (trapsPlaced 213) before SIM_VERSION 167
    expect([o.stalemateRate, o.timeoutRate, o.timeOverRate, o.maxComboHits, o.medianComboHits]).toEqual([0, 0, 0, 13, 1]); // SIM_VERSION 192 (Run boost and stun break live, run-boost-and-stun-break-1227), was 0, 0, 0, 12, 1; SIM_VERSION 190 (the sky no longer acts under a called weather), max combo was 13; SIM_VERSION 185, max combo was 12; SIM_VERSION 182, max combo was 11; SIM_VERSION 181, max combo was 13
  });

  it("timing metrics", () => {
    expect(r.overall.medianSeconds).toBeCloseTo(86.42, 2); // SIM_VERSION 192 (Run boost and stun break live, run-boost-and-stun-break-1227), was 91.04; SIM_VERSION 191 (effects-add-up-and-partners-aim-1228), was 91.04; SIM_VERSION 190 (the sky no longer acts under a called weather; one match gained a round), was 86.22; SIM_VERSION 186, was 98.48; SIM_VERSION 185, was 87.48; SIM_VERSION 181, was 106.14; SIM_VERSION 179, was 106.02; 177, was 106.72
    expect(r.overall.medianRoundSeconds).toBeCloseTo(32.16, 2); // SIM_VERSION 192 (Run boost and stun break live, run-boost-and-stun-break-1227), was 32.28; SIM_VERSION 191 (effects-add-up-and-partners-aim-1228), was 30.46; SIM_VERSION 190 (the sky no longer acts under a called weather), was 31.06; SIM_VERSION 189 (the computer opponent uses its moves), was 32.94; SIM_VERSION 186, was 34.04; SIM_VERSION 185, was 32.62; SIM_VERSION 182, was 32.1; SIM_VERSION 181, was 35.82; SIM_VERSION 179 (was 35.44 at 177; was 35.24 at 176; 33.44 at 175) (was 32.96 before SIM_VERSION 167
    expect(r.overall.medianFirstHitSeconds).toBeCloseTo(1.26, 2); // SIM_VERSION 192 (Run boost and stun break live, run-boost-and-stun-break-1227), was 1.24; SIM_VERSION 191 (effects-add-up-and-partners-aim-1228), was 1.26; SIM_VERSION 189 (the computer opponent uses its moves), was 1.56; SIM_VERSION 186, was 1.8; SIM_VERSION 185, was 1.56; SIM_VERSION 184, was 1.68; SIM_VERSION 182, was 1.56; SIM_VERSION 181, was 1.34; SIM_VERSION 179 (was 1.52 at 176); was 1.48 before SIM_VERSION 167
    expect(r.overall.hitsPerMinute).toBeCloseTo(64.741, 3); // SIM_VERSION 192 (Run boost and stun break live, run-boost-and-stun-break-1227), was 70.764; SIM_VERSION 191 (effects-add-up-and-partners-aim-1228), was 70.664; SIM_VERSION 190 (the sky no longer acts under a called weather), was 69.195; SIM_VERSION 189 (the computer opponent uses its moves), was 66.366; SIM_VERSION 186, was 68.863; SIM_VERSION 185 with the Treenoc life buff, was 68.746; SIM_VERSION 185, was 69.446; SIM_VERSION 184, was 69.437; SIM_VERSION 182, was 70.69; SIM_VERSION 181, was 70.901; SIM_VERSION 179, was 70.33; 177, was 67.434; // was 66.587 before SIM_VERSION 167
  });

  it("per-race win rates", () => {
    expect(raceWinRates(r)).toEqual({ curomo: 0.75, cyclonius: 0.25, echo: 0.5, fiara: 0.5, ishimi: 1, lavax: 0, morblass: 0.5, pax: 0.75, rokcore: 0.5, sindarosa: 0.5, treenoc: 0.25, wispera: 0.5 });
  });

  it("band limits and verdicts", () => {
    expect(funBands(r).map((b) => [b.metric, b.min, b.max, b.ok])).toEqual([
      ["round median s", 25, 60, true], ["time-over rate", 0, 0.15, true], ["stalemate rate", 0, 0, true],
      ["first hit median s", 0, 4, true], ["combo median hits", 2, 4, false], ["combo p90 hits", 0, 8, true],
    ]);
  });
});
