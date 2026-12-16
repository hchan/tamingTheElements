import { describe, expect, it } from 'vitest';
import { hash01 as grimHash01 } from './grim-fx';
import { fmix32, hash01, hashU32 } from './int-hash';
import intHashSrc from './int-hash.ts?raw';

function oldInline(a: number, b: number): number {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

describe('int-hash', () => {
  it('hashU32 equals the old inline formula and hash01 is hashU32 / 2^32 in [0,1)', () => {
    for (let a = -5; a < 200; a += 7) {
      for (let b = -5; b < 300; b += 11) {
        expect(hashU32(a, b)).toBe(oldInline(a, b));
        expect(hash01(a, b)).toBe(oldInline(a, b) / 4294967296);
        expect(hash01(a, b)).toBeGreaterThanOrEqual(0);
        expect(hash01(a, b)).toBeLessThan(1);
      }
    }
  });
  it('fmix32 matches the old ambient finaliser output (uint32)', () => {
    expect(fmix32(86062605)).toBe(1958590721);
    expect(fmix32(0)).toBe(0);
    expect(fmix32(-1)).toBeGreaterThanOrEqual(0);
  });
  it('grim-fx re-exports the same hash01', () => {
    expect(grimHash01).toBe(hash01);
  });
  it('int-hash.ts has no import lines', () => {
    expect(intHashSrc).not.toMatch(/^\s*import\s/m);
  });
});
