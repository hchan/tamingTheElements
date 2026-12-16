/** Cheap integer hash shared by the fx modules (no Math.random: the same inputs always give the same bits). Leaf module: no imports. */
export function hashU32(a: number, b: number): number {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 12)) >>> 0;
}

/** `hashU32` mapped to [0, 1). */
export function hash01(a: number, b: number): number {
  return hashU32(a, b) / 4294967296;
}

/** Murmur3 32-bit finaliser (avalanche step), uint32 out. Callers mix their own inputs first. */
export function fmix32(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
