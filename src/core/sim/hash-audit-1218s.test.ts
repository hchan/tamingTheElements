import { describe, expect, it } from 'vitest';
import { assertNoNaN, hash } from './hash';
import { createSimState, F64_FIELDS, stateArrays } from './state';

/** Independent FNV-1a 32 reference over bytes (little-endian words). */
function refHash(bytes: number[]): number {
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193);
  return h >>> 0;
}
const word = (w: number): number[] => [w & 255, (w >>> 8) & 255, (w >>> 16) & 255, (w >>> 24) & 255];

function refState(s: ReturnType<typeof createSimState>): number {
  const bytes: number[] = [];
  const f = new Float64Array(1);
  const u = new Uint32Array(f.buffer);
  for (const a of stateArrays(s)) {
    for (let i = 0; i < a.length; i++) {
      const v = a[i] as number;
      if (a instanceof Float64Array) {
        if (Number.isNaN(v)) bytes.push(...word(0), ...word(0x7ff80000));
        else if (v === 0) bytes.push(...word(0), ...word(0));
        else { f[0] = v; bytes.push(...word(u[0] as number), ...word(u[1] as number)); }
      } else bytes.push(...word(v >>> 0));
    }
  }
  return refHash(bytes);
}

describe('hash audit 1218s', () => {
  it('matches an independent FNV-1a reference with floats, negatives and high bytes', () => {
    const s = createSimState(0xdeadbeef);
    const f = F64_FIELDS[0] as (typeof F64_FIELDS)[number];
    s[f][0] = 1.5;
    s[f][1] = -2.25;
    s[f][2] = Number.NaN;
    s.world[1] = -5;
    s.world[3] = 0x01020304;
    s.teams[0] = 0xff00ff;
    expect(hash(s)).toBe(refState(s));
    expect(hash(createSimState(7))).toBe(refState(createSimState(7)));
  });
  it('every word byte matters and -0 equals +0', () => {
    const base = hash(createSimState(0));
    for (const v of [1, 0x100, 0x10000, 0x1000000]) {
      const s = createSimState(0);
      s.world[2] = v;
      expect(hash(s)).not.toBe(base);
    }
    const z = createSimState(0);
    const f = F64_FIELDS[0] as (typeof F64_FIELDS)[number];
    z[f][0] = -0;
    expect(hash(z)).toBe(base);
    const n = createSimState(0);
    n[f][0] = Number.NaN;
    expect(hash(n)).not.toBe(base);
  });
  it('assertNoNaN throws with index for NaN and Infinity, honours the disabled flag', () => {
    const s = createSimState(0);
    const f = F64_FIELDS[0] as (typeof F64_FIELDS)[number];
    expect(() => { assertNoNaN(s); }).not.toThrow();
    s[f][3] = Number.POSITIVE_INFINITY;
    expect(() => { assertNoNaN(s); }).toThrow('non-finite value in sim state at index 3');
    expect(() => { assertNoNaN(s, false); }).not.toThrow();
    s[f][3] = Number.NaN;
    expect(() => { assertNoNaN(s); }).toThrow(/index 3/);
  });
});
