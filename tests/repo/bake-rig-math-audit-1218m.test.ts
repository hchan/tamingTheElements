import { describe, expect, it } from 'vitest';
import { IDENT, Q, cosQ16, mul, rq, sinQ16, trs, xf } from '../../tools/assets/bake-rig-math';

describe('bake-rig-math audit 1218m', () => {
  it('sin and cos Q16 quadrants', () => {
    expect(sinQ16(0)).toBe(0);
    expect(sinQ16(30)).toBe(32768);
    expect(sinQ16(90)).toBe(65536);
    expect(sinQ16(120)).toBe(sinQ16(60));
    expect(sinQ16(180)).toBe(0);
    expect(sinQ16(210)).toBe(-32768);
    expect(sinQ16(270)).toBe(-65536);
    expect(sinQ16(330)).toBe(-32768);
    expect(sinQ16(-30)).toBe(-32768);
    expect(sinQ16(390)).toBe(32768);
    expect(cosQ16(0)).toBe(65536);
    expect(cosQ16(180)).toBe(-65536);
  });
  it('rq rounds half up and mul composes', () => {
    expect(rq(Q / 2)).toBe(1);
    expect(rq(Q / 2 - 1)).toBe(0);
    expect(mul(IDENT, IDENT)).toEqual(IDENT);
    const A = [2 * Q, 0, 3, 0, 3 * Q, 5] as const;
    const B = [Q, Q, 7, 2 * Q, Q, 11] as const;
    expect(mul(A, B)).toEqual([2 * Q, 2 * Q, 14 + 3, 6 * Q, 3 * Q, 33 + 5]);
  });
  it('trs and xf', () => {
    expect(trs({ rot: 90, dx: 1, dy: 2, sx: 20000, sy: 5000 }, 10, 20)).toEqual([0, -32768, 11 * Q, 131072, 0, 22 * Q]);
    expect(xf([0, -Q, 5, Q, 0, 7], 2 * Q, 3 * Q)).toEqual([-3 * Q + 5, 2 * Q + 7]);
  });
});
