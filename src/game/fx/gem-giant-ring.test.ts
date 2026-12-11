import { describe, expect, it } from 'vitest';
import { GEM_BUFF_TICKS, GIANT_HURTBOX_CAP_PM } from '../app/gem-powerups';
import { giantRing, giantRingMaxRadius, type GiantRing } from './gem-giant-ring';

const END = 1000;
const START = END - GEM_BUFF_TICKS;

function ring(w: number, h: number, now: number, reduced: boolean): GiantRing {
  const r = giantRing(w, h, END, now, reduced);
  if (r === null) throw new Error('ring expired');
  return r;
}

describe('giant ring geometry', () => {
  it('grows with the box', () => {
    expect(ring(60, 120, START, true).radius).toBeGreaterThan(ring(40, 80, START, true).radius);
  });

  it('never exceeds the hurtbox cap scale', () => {
    for (let t = START; t < END; t++) {
      const r = ring(50, 100, t, false);
      expect(r.radius).toBeLessThanOrEqual((100 * GIANT_HURTBOX_CAP_PM) / 2000);
      expect(r.radius).toBeLessThanOrEqual(giantRingMaxRadius(50, 100));
    }
  });

  it('holds steady under reduced motion', () => {
    const first = ring(50, 100, START, true);
    for (let t = START + 1; t < END; t += 7) {
      const r = ring(50, 100, t, true);
      expect({ ...r, draining: 0 }).toEqual({ ...first, draining: 0 });
    }
  });

  it('pulses when motion is allowed', () => {
    const radii = new Set([0, 10, 25, 40].map((o) => ring(50, 100, START + o, false).radius));
    expect(radii.size).toBeGreaterThan(1);
  });

  it('is null at and after expiry', () => {
    expect(giantRing(50, 100, END, END - 1, false)).not.toBeNull();
    expect(giantRing(50, 100, END, END, false)).toBeNull();
    expect(giantRing(50, 100, END, END + 5, true)).toBeNull();
  });

  it('drains steadily over the buff length', () => {
    let prev = 2;
    for (let t = START; t < END; t += 10) {
      const d = ring(50, 100, t, false).draining;
      expect(d).toBeLessThan(prev);
      prev = d;
    }
    expect(ring(50, 100, START, false).draining).toBe(1);
  });
});
