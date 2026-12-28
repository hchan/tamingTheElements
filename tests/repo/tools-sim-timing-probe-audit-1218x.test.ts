import { describe, expect, it } from "vitest";
import { probeRace } from "../../tools/sim/move-probe";
import { superTiming } from "../../tools/sim/super-timing";

describe("super-timing exact values (audit 1218x)", () => {
  it("fiara super on rokcore at point blank", () => {
    const r = superTiming("fiara", "rokcore", 0);
    expect([r.first, r.hits]).toEqual([17, 5]);
    expect([r.by20, r.by30, r.by60, r.by90, r.total]).toEqual([29.1, 29.1, 51.1, 51.1, 51.1]);
  });
  it("a 300 px gap changes nothing for fiara", () => {
    const r = superTiming("fiara", "rokcore", 300);
    expect([r.first, r.hits, r.total]).toEqual([17, 5, 51.1]);
  });
  it("rokcore on wispera at 100 px", () => {
    const r = superTiming("rokcore", "wispera", 100);
    expect([r.first, r.hits, r.by20, r.by30, r.by60, r.total]).toEqual([23, 2, 0, 10.6, 14.4, 14.4]); // SIM_VERSION 186 (day-phase damage live), was 9.7, 13.1, 13.1
  });
});

describe("move-probe exact values (audit 1218x)", () => {
  const num = (s: string | undefined, re: RegExp): number => Number(re.exec(s ?? "")?.[1]);
  it.each([["fiara", 7, 253.05, -9.45, 274], ["rokcore", 5.04, 182.196, -6.804, 381], ["wispera", 5, 180.75, -6.75, 384]] as const)(
    "%s speed, dash, reversal and crossing time",
    (race, speed, dash, rev, cross) => {
      const l = probeRace(race);
      expect(num(l[0], /speed ([\d.]+) walk/)).toBeCloseTo(speed, 6);
      expect(num(l[0], /cross ticks (\d+)$/)).toBe(cross);
      expect(num(l[1], /distance (-?[\d.e-]+) px/)).toBeCloseTo(dash, 3);
      expect(l[1]).toContain("in 12 ticks; free again after 18");
      expect(num(l[2], /dx (-?[\d.e-]+)$/)).toBeCloseTo(rev, 3);
    },
  );
});
