import { describe, expect, it } from "vitest";
import { GARRISON_COMPARATORS, sortGarrison } from "../rules/garrison";
import type { GarrisonEntry } from "../rules/garrison";

const e = (id: string, experience: number, characterName: string): GarrisonEntry => ({
  id,
  experience,
  characterName,
  createdTime: 0,
  lastModifiedTime: 0,
});

describe("garrison comparators: exact results (audit 1218ad)", () => {
  it("return exactly -1, 0 or 1 for each order", () => {
    const lo = e("a", 1, "Fiara");
    const hi = e("b", 9, "Pax");
    expect(GARRISON_COMPARATORS[1](lo, hi)).toBe(1);
    expect(GARRISON_COMPARATORS[1](hi, lo)).toBe(-1);
    expect(GARRISON_COMPARATORS[2](lo, hi)).toBe(-1);
    expect(GARRISON_COMPARATORS[2](hi, lo)).toBe(1);
    expect(GARRISON_COMPARATORS[3](lo, lo)).toBe(0);
  });

  it("falls back to id on a tie with exactly -1 and 1", () => {
    const a = e("a", 5, "Echo");
    const b = e("b", 5, "Echo");
    for (const k of [1, 2, 3] as const) {
      expect(GARRISON_COMPARATORS[k](a, b)).toBe(-1);
      expect(GARRISON_COMPARATORS[k](b, a)).toBe(1);
    }
  });

  it("sortGarrison yields exact id sequences per order, unknown order acts as 1", () => {
    const list = [e("x1", 3, "Pax"), e("x2", 7, "Fiara"), e("x3", 3, "Echo"), e("x4", 7, "Echo")];
    const ids = (o: number): string[] => sortGarrison(list, o).map((g) => g.id);
    expect(ids(1)).toEqual(["x4", "x2", "x3", "x1"]);
    expect(ids(2)).toEqual(["x4", "x3", "x2", "x1"]);
    expect(ids(99)).toEqual(["x4", "x2", "x3", "x1"]);
    expect(list.map((g) => g.id)).toEqual(["x1", "x2", "x3", "x4"]);
  });
});
