import { describe, expect, it } from 'vitest';
import { PATH_END, PATH_START, boulderPath, type PathFx } from './boulder-path-fx';
import { ROLL_TICKS } from './quarrak-fx';

const at = (...a: Parameters<typeof boulderPath>): PathFx => {
  const p = boulderPath(...a);
  if (!p) throw new Error('no marker');
  return p;
};

describe('boulderPath', () => {
  it('runs from the caster along the roll lane to where the roll ends, facing right', () => {
    const p = at(100, 200, 0, 0, false);
    expect(p.dashes[0]?.[0]).toBe(100 + PATH_START);
    expect(p.dashes.every(([x0, y0, x1, y1]) => y0 === 222 && y1 === 222 && x1 > x0)).toBe(true);
    expect(p.head[0]).toBe(100 + PATH_END);
  });
  it('mirrors for a west-facing caster', () => {
    const p = at(500, 200, 4, 0, false);
    expect(p.head[0]).toBe(500 - PATH_END);
    expect(p.dashes.every(([x0, , x1]) => x1 < x0)).toBe(true);
  });
  it('is only alive from the cast until the roll ends', () => {
    expect(boulderPath(0, 0, 0, -1, false)).toBeUndefined();
    expect(boulderPath(0, 0, 0, ROLL_TICKS + 1, false)).toBeUndefined();
    expect(at(0, 0, 0, ROLL_TICKS, false).alpha).toBe(0);
  });
  it('fades in normal motion and holds steady alpha in reduced motion', () => {
    expect(at(0, 0, 0, 30, false).alpha).toBeLessThan(at(0, 0, 0, 13, false).alpha);
    expect(at(0, 0, 0, 0, true).alpha).toBe(at(0, 0, 0, 35, true).alpha);
  });
});
