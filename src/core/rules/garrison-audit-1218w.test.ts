import { describe, expect, it } from "vitest";
import { compareStrings } from "../math/compare";
import { seedSfc32 } from "../rng/seed";
import { addCaptured, metaIdSource, sortGarrison } from "./garrison";
import type { GarrisonEntry } from "./garrison";

const e = (id: string, experience: number, characterName: string): GarrisonEntry => ({
  id,
  experience,
  characterName,
  createdTime: 0,
  lastModifiedTime: 0,
});
const ids = (g: readonly GarrisonEntry[]): string => g.map((x) => x.id).join("");

describe("garrison audit (1218w)", () => {
  it("unknown and multi-word names sort as void, after every real element", () => {
    const rows = [e("1", 5, "Aaa Unknown"), e("2", 5, "Morblass"), e("3", 5, "Eternal Void"), e("4", 5, "Fiara")];
    expect(ids(sortGarrison(rows, 3))).toBe("4213");
  });
  it("order 2 breaks name ties by experience desc then element, order 3 ties by experience then name", () => {
    const rows = [e("a", 1, "Echo"), e("b", 7, "Echo"), e("c", 7, "Echo")];
    expect(ids(sortGarrison(rows, 2))).toBe("bca");
    const el = [e("x", 3, "Pax"), e("y", 9, "Lavax"), e("z", 9, "Fiara")];
    expect(ids(sortGarrison(el, 3))).toBe("zyx");
  });
  it("unknown order falls back to order 1 and the input is not reordered", () => {
    const rows = [e("a", 1, "Pax"), e("b", 9, "Pax")];
    expect(ids(sortGarrison(rows, 0))).toBe("ba");
    expect(ids(sortGarrison(rows, 99))).toBe("ba");
    expect(ids(rows)).toBe("ab");
  });
  it("meta ids keep the uuid layout over many draws", () => {
    const src = metaIdSource(seedSfc32(7, "meta"));
    const variants = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const id = src.next();
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      variants.add(id.charAt(19));
    }
    expect([...variants].sort(compareStrings).join("")).toBe("89ab");
  });
  it("addCaptured keeps other save fields and starts at zero experience", () => {
    const save = { garrison: [] as GarrisonEntry[], garrisonSortOrder: 2 };
    const next = addCaptured(save, "Pax", { now: () => 5 }, { next: () => "i" });
    expect(next.garrisonSortOrder).toBe(2);
    expect(next.garrison[0]?.experience).toBe(0);
    expect(next.garrison[0]?.createdTime).toBe(5);
    expect(next.garrison[0]?.lastModifiedTime).toBe(5);
  });
});
describe("garrison comparators, tie keys (1218w)", () => {
  it("order 1 prefers name over element on equal experience", () => {
    expect(ids(sortGarrison([e("f", 4, "Fiara"), e("e", 4, "Echo")], 1))).toBe("ef");
  });
  it("order 3 prefers experience over name inside one element", () => {
    expect(ids(sortGarrison([e("f", 1, "Fiara"), e("l", 9, "Lavax")], 3))).toBe("lf");
  });
  it("equal rows are ordered by id whatever the input order and order 1 and 2 differ", () => {
    const rows = [e("b", 2, "Pax"), e("a", 2, "Pax")];
    for (const o of [1, 2, 3]) expect(ids(sortGarrison(rows, o))).toBe("ab");
    const mix = [e("p", 1, "Pax"), e("q", 9, "Echo")];
    expect(ids(sortGarrison(mix, 1))).toBe("qp");
    expect(ids(sortGarrison(mix, 2))).toBe("qp");
    const mix2 = [e("p", 9, "Pax"), e("q", 1, "Echo")];
    expect(ids(sortGarrison(mix2, 1))).toBe("pq");
    expect(ids(sortGarrison(mix2, 2))).toBe("qp");
  });
  it("meta ids use every hex digit", () => {
    const src = metaIdSource(seedSfc32(11, "meta"));
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) for (const ch of src.next().replace(/-/g, "")) seen.add(ch);
    expect([...seen].sort(compareStrings).join("")).toBe("0123456789abcdef");
  });
});
