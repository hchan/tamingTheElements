import { describe, expect, it } from 'vitest';
import { assertNoNaN, hash } from './hash';
import { createSimState, stateArrays, type SimState } from './state';

/** Independent FNV-1a 32 over little-endian bytes, written with DataView so it is byte-order free. */
function refHash(s: SimState): number {
  let h = 0x811c9dc5;
  const feed = (b: number): void => {
    h = Math.imul(h ^ b, 0x01000193);
  };
  const dv = new DataView(new ArrayBuffer(8));
  for (const a of stateArrays(s)) {
    for (let i = 0; i < a.length; i++) {
      const v = a[i] as number;
      if (a instanceof Float64Array) {
        if (v !== v) dv.setUint32(0, 0x7ff80000, true);
        else dv.setFloat64(0, v === 0 ? 0 : v, true);
        if (v !== v) {
          dv.setUint32(0, 0, true);
          dv.setUint32(4, 0x7ff80000, true);
        }
        for (let b = 0; b < 8; b++) feed(dv.getUint8(b));
      } else {
        dv.setUint32(0, v >>> 0, true);
        for (let b = 0; b < 4; b++) feed(dv.getUint8(b));
      }
    }
  }
  return h >>> 0;
}

describe('hash mutation guards', () => {
  it('matches an independent byte-wise FNV-1a over mixed content', () => {
    const s = createSimState(0xdeadbeef);
    s.x[3] = 1.5;
    s.y[7] = -2.25e10;
    s.hp[1] = 123456.789;
    s.kind[2] = 0x01020304;
    s.team[5] = -1;
    s.hitMask[9] = 0x80000000 | 0;
    s.world[4] = 0x7fffffff;
    s.rng[2] = 0xfedcba98;
    expect(hash(s)).toBe(refHash(s));
    expect(hash(createSimState(0))).toBe(refHash(createSimState(0)));
  });

  it('every byte of a 32-bit word and both float words reach the hash', () => {
    const base = hash(createSimState(1));
    const seen = new Set<number>([base]);
    for (const w of [0x1, 0x100, 0x10000, 0x1000000]) {
      const s = createSimState(1);
      s.kind[0] = w;
      seen.add(hash(s));
    }
    for (const v of [1, 1e-300, 1e300, 1.0000000000000002]) {
      const s = createSimState(1);
      s.x[0] = v;
      seen.add(hash(s));
    }
    expect(seen.size).toBe(9);
  });

  it('position in the stream matters', () => {
    const a = createSimState(1);
    const b = createSimState(1);
    a.x[0] = 5;
    b.x[1] = 5;
    expect(hash(a)).not.toBe(hash(b));
    const c = createSimState(1);
    const d = createSimState(1);
    c.hp[0] = 5;
    d.maxHp[0] = 5;
    expect(hash(c)).not.toBe(hash(d));
  });

  it('-0 equals +0 and every NaN equals the canonical NaN, distinct from zero', () => {
    const z = createSimState(1);
    const nz = createSimState(1);
    nz.x[0] = -0;
    expect(hash(nz)).toBe(hash(z));
    const n1 = createSimState(1);
    const n2 = createSimState(1);
    n1.x[0] = NaN;
    const buf = new Uint32Array(new Float64Array([NaN]).buffer);
    const f = new Float64Array(1);
    const w = new Uint32Array(f.buffer);
    w[0] = (buf[0] as number) ^ 1;
    w[1] = (buf[1] as number) | 1;
    n2.x[0] = f[0] as number;
    expect(n2.x[0]).toBeNaN();
    expect(hash(n1)).toBe(hash(n2));
    expect(hash(n1)).not.toBe(hash(z));
    expect(hash(n1)).toBe(refHash(n1));
  });

  it('returns an unsigned 32-bit integer', () => {
    for (let seed = 0; seed < 20; seed++) {
      const h = hash(createSimState(seed));
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(0xffffffff);
    }
  });

  it('assertNoNaN throws on NaN and infinity with the index, ignores int arrays and honours enabled=false', () => {
    const s = createSimState(1);
    expect(() => { assertNoNaN(s); }).not.toThrow();
    s.y[6] = NaN;
    expect(() => { assertNoNaN(s); }).toThrow('non-finite value in sim state at index 6');
    expect(() => { assertNoNaN(s, false); }).not.toThrow();
    s.y[6] = 0;
    s.h[0] = Infinity;
    expect(() => { assertNoNaN(s); }).toThrow('index 0');
    s.h[0] = -Infinity;
    expect(() => { assertNoNaN(s); }).toThrow('non-finite');
    s.h[0] = 0;
    s.kind[0] = 2147483647;
    expect(() => { assertNoNaN(s); }).not.toThrow();
  });
});
