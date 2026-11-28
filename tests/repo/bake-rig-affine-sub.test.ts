import { describe, expect, it } from 'vitest';
import { IDENT, Q, cosQ16, mul, trs, xf } from '../../tools/assets/bake-rig-math';
import { expandAction, sampOf } from '../../tools/assets/bake-rig-sub';
import type { RigAction } from '../../tools/assets/bake-rig-types';

describe('bake-rig-math affine helpers', () => {
  it('cosQ16 is sin shifted by 90 degrees', () => {
    expect(cosQ16(0)).toBe(Q);
    expect(cosQ16(90)).toBe(0);
    expect(cosQ16(180)).toBe(-Q);
  });

  it('trs with a neutral pose is a pure translation; xf and mul respect IDENT', () => {
    const m = trs({ rot: 0, dx: 2, dy: -3, sx: 10000, sy: 10000 }, 10, 20);
    expect(m.map((v) => v + 0)).toEqual([Q, 0, 12 * Q, 0, Q, 17 * Q]); // +0 folds the -0 from the negated sine
    expect(xf(m, 5 * Q, 5 * Q)).toEqual([17 * Q, 22 * Q]);
    const z = (a: readonly number[]): number[] => a.map((v) => v + 0);
    expect(z(mul(IDENT, m))).toEqual(z(m));
    expect(z(mul(m, IDENT))).toEqual(z(m));
  });

  it('trs rot 90 maps +x to +y', () => {
    const m = trs({ rot: 90, dx: 0, dy: 0, sx: 10000, sy: 10000 }, 0, 0);
    expect(xf(m, Q, 0)).toEqual([0, Q]);
  });
});

describe('bake-rig-sub sampOf and expandAction', () => {
  it('sampOf on a key frame has r 0; between keys it wraps when looping and clamps otherwise', () => {
    expect(sampOf(4, 2, 3, true)).toEqual({ f: 4, k: 2, j: 2, j1: 2, r: 0 });
    expect(sampOf(5, 2, 3, true)).toEqual({ f: 5, k: 2, j: 2, j1: 0, r: 1 });
    expect(sampOf(5, 2, 3, false)).toEqual({ f: 5, k: 2, j: 2, j1: 2, r: 1 });
  });

  it('expandAction returns the same action for sub 1 and multiplies frames and curve length otherwise', () => {
    const one = { frames: 3, curves: { a: { rot: [0, 10, 20] } } } as unknown as RigAction;
    expect(expandAction(one, true)).toBe(one);
    const two = { ...one, sub: 2 } as RigAction;
    const out = expandAction(two, true);
    expect(out.frames).toBe(6);
    const rot = out.curves?.a?.rot ?? [];
    expect(rot).toHaveLength(6);
    expect([rot[0], rot[2], rot[4]]).toEqual([0, 10, 20]);
  });
});
