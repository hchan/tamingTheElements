import { describe, expect, it } from 'vitest';
import { CRIMSON_TICKS, crimsonFan, paintCrimsonFan, type CrimsonFan, type CrimsonPen } from './crimson-fire-cue';

const at = (age: number, dir = 0, reduced = false): CrimsonFan => {
  const f = crimsonFan(0, 0, dir, age, reduced);
  if (!f) throw new Error('expected a cue');
  return f;
};

describe('crimson fire cast cue', () => {
  it('is live only between the cast and its last tick', () => {
    expect(crimsonFan(0, 0, 0, CRIMSON_TICKS + 1, false)).toBeUndefined();
    expect(crimsonFan(0, 0, 0, -1, false)).toBeUndefined();
    expect(at(0).embers.length).toBe(6);
  });
  it('fans out in front of the caster, mirrored when facing west', () => {
    expect(at(8, 0).tri[1]?.x).toBeGreaterThan(0);
    expect(at(8, 4).tri[1]?.x).toBeLessThan(0);
  });
  it('widens to the 80 px hit box and fades', () => {
    expect(Math.abs((at(10).tri[1]?.x ?? 0))).toBeGreaterThan(Math.abs(at(1).tri[1]?.x ?? 0));
    expect(at(12).alpha).toBeLessThan(at(1).alpha);
  });
  it('reduced motion: one still wedge, no embers', () => {
    expect(at(2, 0, true)).toEqual(at(9, 0, true));
    expect(at(2, 0, true).embers.length).toBe(0);
  });
  it('paints a wedge plus one circle per ember', () => {
    let tris = 0;
    let dots = 0;
    const pen: CrimsonPen = { fillStyle: () => pen, fillTriangle: () => { tris++; return pen; }, fillCircle: () => { dots++; return pen; } };
    paintCrimsonFan(pen, at(5));
    expect([tris, dots]).toEqual([1, 6]);
  });
});
