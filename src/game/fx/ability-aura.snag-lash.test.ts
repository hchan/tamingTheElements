import { describe, expect, it } from 'vitest';
import { LASH_TICKS, SNAG_REACH, snagLash, type Lash } from './ability-aura';

function lash(x: number, y: number, dir: number, age: number, reduced: boolean): Lash {
  const l = snagLash(x, y, dir, age, reduced);
  if (!l) throw new Error('no lash');
  return l;
}

describe('snagLash', () => {
  it('is undefined before the cast and after the lash is over', () => {
    expect(snagLash(0, 0, 0, -1, false)).toBeUndefined();
    expect(snagLash(0, 0, 0, LASH_TICKS + 1, false)).toBeUndefined();
    expect(snagLash(0, 0, 0, LASH_TICKS, false)?.pts.length).toBeGreaterThan(0);
  });

  it('reduced motion draws the full length straight along dir8 and stays still', () => {
    const a = lash(100, 50, 0, 0, true);
    const b = lash(100, 50, 0, 5, true);
    expect(a.pts).toEqual(b.pts);
    expect(a.pts[0]).toBeCloseTo(100, 6);
    expect(a.pts[a.pts.length - 2]).toBeCloseTo(100 + SNAG_REACH, 6);
  });

  it('grows with age, then fades to zero alpha at the end', () => {
    const young = lash(0, 0, 0, 0, false);
    const grown = lash(0, 0, 0, 10, false);
    expect(Math.hypot(young.knot.x, young.knot.y)).toBeLessThan(Math.hypot(grown.knot.x, grown.knot.y));
    expect(grown.alpha).toBe(1);
    expect(lash(0, 0, 0, LASH_TICKS, false).alpha).toBeCloseTo(0, 6);
  });

  it('dir 2 points north (screen y decreases)', () => {
    const l = lash(0, 0, 2, 10, true);
    expect(l.pts[l.pts.length - 1]).toBeLessThan(0);
  });
});
