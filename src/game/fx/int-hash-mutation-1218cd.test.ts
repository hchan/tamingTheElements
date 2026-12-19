import { describe, expect, it } from 'vitest';
import { fmix32, hash01, hashU32 } from './int-hash';

// Mutation audit 1218cd: exact outputs pinned from the unmutated module (Math.imul only, so cross-engine stable).
describe('int-hash mutation audit', () => {
  it('hashU32 pinned values', () => {
    expect(hashU32(0, 0)).toBe(2848124428);
    expect(hashU32(1, 0)).toBe(1860780049);
    expect(hashU32(0, 1)).toBe(3162922438);
    expect(hashU32(12345, 678)).toBe(1803339186);
    expect(hashU32(-1, -7)).toBe(0);
  });
  it('hashU32 is asymmetric and always a uint32', () => {
    expect(hashU32(3, 9)).not.toBe(hashU32(9, 3));
    for (let i = 0; i < 50; i++) {
      const h = hashU32(i, i * 7);
      expect(Number.isInteger(h) && h >= 0 && h <= 0xffffffff).toBe(true);
    }
  });
  it('hash01 divides by 2^32 and stays below 1', () => {
    expect(hash01(12345, 678)).toBe(1803339186 / 4294967296);
    expect(hash01(0, 0)).toBe(2848124428 / 4294967296);
    for (let i = 0; i < 50; i++) expect(hash01(i, 3)).toBeLessThan(1);
  });
  it('fmix32 pinned values', () => {
    expect(fmix32(0)).toBe(0);
    expect(fmix32(1)).toBe(1364076727);
    expect(fmix32(0xdeadbeef)).toBe(233162409);
    expect(fmix32(-1)).toBe(2180083513);
  });
});
