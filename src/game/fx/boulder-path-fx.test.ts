import { describe, expect, it } from 'vitest';
import { PATH_END, PATH_START, boulderPath, paintBoulderPath, type PathFx } from './boulder-path-fx';
import { recordGfx } from './record-gfx-testkit';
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
    expect(p.dashes.length).toBeGreaterThan(0);
    expect(p.dashes.every(([x0, y0, x1, y1]) => y0 === 222 && y1 === 222 && x1 > x0)).toBe(true);
    expect(p.head[0]).toBe(100 + PATH_END);
  });
  it('mirrors for a west-facing caster', () => {
    const p = at(500, 200, 4, 0, false);
    expect(p.head[0]).toBe(500 - PATH_END);
    expect(p.dashes.length).toBeGreaterThan(0);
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

describe('paintBoulderPath', () => {
  const paint = (p: PathFx) => {
    const { gfx, calls } = recordGfx<number>();
    paintBoulderPath(gfx, p);
    return calls;
  };
  it('draws each dash twice, underlay then dust', () => {
    const p = at(100, 200, 0, 0, false);
    const lines = paint(p).filter((c) => c.fn === 'lineBetween');
    expect(lines).toHaveLength(2 * p.dashes.length);
    expect(lines.slice(0, p.dashes.length).map((c) => c.args)).toEqual(p.dashes.map((d) => [...d]));
    expect(lines.slice(p.dashes.length).map((c) => c.args)).toEqual(p.dashes.map((d) => [...d]));
    const styles = paint(p).filter((c) => c.fn === 'lineStyle');
    expect(styles.map((c) => c.args[1])).toEqual([0x000000, expect.any(Number)]);
    expect(styles[0]?.args[0]).toBeGreaterThan(styles[1]?.args[0] ?? 99);
  });
  it('fills the arrowhead twice, the shadow offset by (+1,+2)', () => {
    const p = at(100, 200, 0, 0, false);
    const tris = paint(p).filter((c) => c.fn === 'fillTriangle');
    expect(tris).toHaveLength(2);
    const [a, b, c, d, e, h] = p.head;
    expect(tris[0]?.args).toEqual([a + 1, b + 2, c + 1, d + 2, e + 1, h + 2]);
    expect(tris[1]?.args).toEqual([a, b, c, d, e, h]);
  });
  it('scales every stroke and fill alpha with the marker alpha', () => {
    const half = { ...at(0, 0, 0, 0, true), alpha: 0.5 };
    const full = { ...half, alpha: 1 };
    const alphas = (p: PathFx) => paint(p).filter((c) => c.fn === 'lineStyle' || c.fn === 'fillStyle').map((c) => c.args[c.fn === 'lineStyle' ? 2 : 1]);
    expect(alphas(half)).toEqual(alphas(full).map((a) => (a ?? 0) / 2));
  });
});
