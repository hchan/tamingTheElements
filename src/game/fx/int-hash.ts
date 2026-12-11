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
