import { describe, expect, it } from 'vitest';
import { count, life, makeCtx, makeParts, put, sstep, wallFade } from './idle-aura-look';

describe('idle-aura-look helpers', () => {
  it('sstep clamps and is smooth at the midpoint', () => {
    expect(sstep(0, 10, -5)).toBe(0);
    expect(sstep(0, 10, 15)).toBe(1);
    expect(sstep(0, 10, 5)).toBe(0.5);
  });

  it('wallFade is 1 with no wall, 0 from 24 px above the foot, 1 from 8 px below', () => {
    expect(wallFade(0, Number.NEGATIVE_INFINITY)).toBe(1);
    expect(wallFade(76, 100)).toBe(0);
    expect(wallFade(50, 100)).toBe(0);
    expect(wallFade(108, 100)).toBe(1);
    expect(wallFade(92, 100)).toBe(0.5);
  });

  it('life is 0.5 when reduced, otherwise in [0,1) and deterministic', () => {
    expect(life(3, 7, 123, 20, 40, true)).toBe(0.5);
    const a = life(3, 7, 123, 20, 40, false);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(1);
    expect(life(3, 7, 123, 20, 40, false)).toBe(a);
    // one full period later (fixed period when minP == maxP) gives the same life
    expect(life(3, 7, 30 + 60, 30, 30, false)).toBeCloseTo(life(3, 7, 60, 30, 30, false), 9);
  });

  it('put writes a part and returns the next index, or the same index past the cap', () => {
    const out = makeParts(3);
    expect(put(out, 1, 3, 1, 2, 3, 0.4, 0.5, 'ember', 0xff, true, false)).toBe(2);
    expect(out[1]).toEqual({ x: 1, y: 2, size: 3, alpha: 0.4, rot: 0.5, frame: 'ember', color: 0xff, add: true, front: false });
    expect(out[0]?.frame).toBe('');
    expect(put(out, 2, 2, 9, 9, 9, 1, 0, 'x', 1, false, true)).toBe(2);
    expect(out[2]?.frame).toBe('');
    expect(put(out, 5, 9, 9, 9, 9, 1, 0, 'x', 1, false, true)).toBe(5);
  });

  it('count scales by tier and small boxes, floors at 1, and caps when reduced', () => {
    const c = makeCtx();
    const tall = { x: 0, y: 0, w: 30, h: 80 };
    const short = { x: 0, y: 0, w: 30, h: 30 };
    expect(count(10, c, tall)).toBe(10);
    expect(count(10, c, short)).toBe(5);
    c.tier = 'min';
    expect(count(1, c, short)).toBe(1);
    c.tier = 'phone';
    expect(count(10, c, tall)).toBe(5);
    c.tier = 'full';
    c.reduced = true;
    expect(count(10, c, tall, 3)).toBe(3);
  });
});
