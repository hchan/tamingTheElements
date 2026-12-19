import { describe, expect, it } from "vitest";
import { ReorderBuffer } from "./seq";

describe("ReorderBuffer audit 1218z", () => {
  it("timeout skip is inclusive at exactly skipMs and delivers in wrap order", () => {
    const b = new ReorderBuffer<string>(8, 40);
    b.push(2, "c", 100);
    b.push(1, "b", 110);
    expect(b.poll(139)).toEqual([]);
    expect(b.holding).toBe(2);
    expect(b.poll(140)).toEqual(["b", "c"]);
    expect(b.nextSeq).toBe(3);
    expect(b.holding).toBe(0);
  });
  it("gap clock starts at the first held frame, not later ones, and resets after release", () => {
    const b = new ReorderBuffer<string>(8, 40);
    b.push(2, "c", 0);
    b.push(3, "d", 30);
    expect(b.poll(40)).toEqual(["c", "d"]);
    b.push(6, "g", 100);
    expect(b.poll(139)).toEqual([]);
    expect(b.poll(140)).toEqual(["g"]);
  });
  it("gap clock resets when the gap fills before the timeout", () => {
    const b = new ReorderBuffer<string>(8, 40);
    b.push(1, "b", 0);
    expect(b.push(0, "a", 10)).toEqual(["a", "b"]);
    expect(b.push(3, "d", 100)).toEqual([]);
    expect(b.poll(139)).toEqual([]);
  });
  it("holdMax is a strict limit: exactly holdMax held frames still wait", () => {
    const b = new ReorderBuffer<number>(2, 1000);
    b.push(1, 1, 0);
    expect(b.push(2, 2, 0)).toEqual([]);
    expect(b.holding).toBe(2);
  });
  it("an empty buffer never clears or moves nextSeq on a late poll", () => {
    const b = new ReorderBuffer<string>(8, 40);
    b.push(0, "a", 0);
    b.push(1, "b", 1);
    expect(b.poll(1000)).toEqual([]);
    expect(b.nextSeq).toBe(2);
    b.push(4, "e", 2000);
    expect(b.poll(2039)).toEqual([]);
  });
});
