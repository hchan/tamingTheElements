import { describe, expect, it } from "vitest";
import { fmix32, hash01, hashU32 } from "./int-hash";

describe("int-hash mutation audit", () => {
  it("hashU32 pins exact bits and is order sensitive", () => {
    expect(hashU32(0, 0)).toBe(2848124428);
    expect(hashU32(1, 2)).toBe(3638984824);
    expect(hashU32(2, 1)).toBe(4164900754);
    expect(hashU32(123, 456)).toBe(689448721);
  });
  it("hash01 divides by 2^32", () => {
    expect(hash01(3, 4)).toBeCloseTo(0.06436985568143427, 15);
    expect(hash01(0, 0)).toBe(2848124428 / 4294967296);
  });
  it("fmix32 matches murmur3 finaliser vectors", () => {
    expect(fmix32(0)).toBe(0);
    expect(fmix32(1)).toBe(1364076727);
    expect(fmix32(0xdeadbeef)).toBe(233162409);
  });
});
