import { describe, expect, it } from 'vitest';
import { CorrectionSmoother } from './correction-smoother';
import { CORRECTION_DECAY, CORRECTION_MAX_PX, CORRECTION_MIN_PX } from './online-tuning';

const at = (x: number, y = 0) => ({ x, y, px: x, py: y });

/** Draws id 1 at (100, 50) with no motion, then a rollback frame where the sim now says (x, y). */
function rolled(x: number, y: number) {
  const s = new CorrectionSmoother();
  s.begin(0, 1);
  s.apply(1, at(100, 50));
  s.begin(1, 2);
  const c = at(x, y);
  s.apply(1, c);
  return { s, c };
}

describe('CorrectionSmoother audit', () => {
  it('blends from CORRECTION_MIN_PX on either axis and ignores less, shifting x/px and y/py together', () => {
    const lo = rolled(100 - CORRECTION_MIN_PX + 0.1, 50);
    expect(lo.c.x).toBeCloseTo(100 - CORRECTION_MIN_PX + 0.1, 9);
    const ex = rolled(100 - CORRECTION_MIN_PX, 50);
    expect(ex.c.x).toBeCloseTo(100 - CORRECTION_MIN_PX + CORRECTION_MIN_PX * CORRECTION_DECAY, 9);
    expect(ex.c.px).toBeCloseTo(ex.c.x, 9);
    expect(ex.c.y).toBe(50);
    const ey = rolled(100, 40);
    expect(ey.c.x).toBe(100);
    expect(ey.c.px).toBe(100);
    expect(ey.c.y).toBeCloseTo(40 + 10 * CORRECTION_DECAY, 9);
    expect(ey.c.py).toBeCloseTo(ey.c.y, 9);
    const ly = rolled(100, 50 - CORRECTION_MIN_PX + 0.1);
    expect(ly.c.y).toBeCloseTo(50 - CORRECTION_MIN_PX + 0.1, 9);
  });

  it('drags a gap of exactly CORRECTION_MAX_PX but treats a bigger one on either axis as a teleport', () => {
    const edge = rolled(100 - CORRECTION_MAX_PX, 50);
    expect(edge.c.x).toBeCloseTo(100 - CORRECTION_MAX_PX + CORRECTION_MAX_PX * CORRECTION_DECAY, 9);
    const tx = rolled(100 - CORRECTION_MAX_PX - 1, 50);
    expect(tx.c.x).toBe(100 - CORRECTION_MAX_PX - 1);
    const ty = rolled(100, 50 - CORRECTION_MAX_PX - 1);
    expect(ty.c.y).toBe(50 - CORRECTION_MAX_PX - 1);
    const tyx = rolled(100, 50 + CORRECTION_MAX_PX + 1);
    expect(tyx.c.y).toBe(50 + CORRECTION_MAX_PX + 1);
  });

  it('a teleport also drops an offset already being blended', () => {
    const { s } = rolled(90, 50);
    s.begin(2, 3);
    const c = at(1000, 50);
    s.apply(1, c);
    expect(c.x).toBe(1000);
    s.begin(2, 4);
    const d = at(1000, 50);
    s.apply(1, d);
    expect(d.x).toBe(1000);
  });

  it('does not blend when the sim tick runs backwards: no negative advance', () => {
    const s = new CorrectionSmoother();
    s.begin(0, 10);
    s.apply(1, { x: 100, y: 0, px: 90, py: 0 });
    s.begin(1, 4);
    const c = { x: 100, y: 0, px: 90, py: 0 };
    s.apply(1, c);
    expect(c.x).toBe(100);
  });

  it('scales the expected motion by the ticks advanced, and stacks consecutive corrections', () => {
    const s = new CorrectionSmoother();
    s.begin(0, 1);
    s.apply(1, { x: 100, y: 0, px: 90, py: 0 });
    s.begin(1, 3);
    const c = { x: 100, y: 0, px: 90, py: 0 };
    s.apply(1, c);
    expect(c.x).toBeCloseTo(100 + 20 * CORRECTION_DECAY, 9);
    expect(c.px).toBeCloseTo(90 + 20 * CORRECTION_DECAY, 9);
    s.begin(2, 3);
    const d = { x: 100, y: 0, px: 100, py: 0 };
    s.apply(1, d);
    expect(d.x).toBeCloseTo(100 + 20 * CORRECTION_DECAY * CORRECTION_DECAY + 0, 9);
  });

  it('keeps ids apart, ends a blend below half a pixel, and clear forgets everything', () => {
    const s = new CorrectionSmoother();
    s.begin(0, 1);
    s.apply(1, at(100, 0));
    s.apply(2, at(300, 0));
    s.begin(1, 2);
    const a = at(90, 0);
    const b = at(300, 0);
    s.apply(1, a);
    s.apply(2, b);
    expect(a.x).toBeCloseTo(90 + 10 * CORRECTION_DECAY, 9);
    expect(b.x).toBe(300);
    let n = 0;
    let last = a.x;
    for (let i = 0; i < 40 && last !== 90; i++, n++) {
      s.begin(1, 3 + i);
      const d = at(90, 0);
      s.apply(1, d);
      last = d.x;
    }
    expect(last).toBe(90);
    expect(n).toBeLessThan(40);
    const t = rolled(80, 50);
    t.s.clear();
    t.s.begin(2, 3);
    const e = at(80, 50);
    t.s.apply(1, e);
    expect(e.x).toBe(80);
  });

  it('a vertical gap of exactly CORRECTION_MAX_PX is still blended', () => {
    const c = rolled(100, 50 - CORRECTION_MAX_PX).c;
    expect(c.y).toBeCloseTo(50 - CORRECTION_MAX_PX + CORRECTION_MAX_PX * CORRECTION_DECAY, 9);
  });

  it('a second rollback adds its gap to the offset still decaying', () => {
    const s = new CorrectionSmoother();
    s.begin(0, 1);
    s.apply(1, at(100, 0));
    s.begin(1, 2);
    s.apply(1, at(90, 0));
    s.begin(2, 3);
    const c = at(80, 0);
    s.apply(1, c);
    expect(c.x).toBeCloseTo(80 + (10 * CORRECTION_DECAY + 10) * CORRECTION_DECAY, 9);
  });
});
