import { describe, expect, it } from 'vitest';
import { MOTES, mote, type Mote } from './terrain-ambient';

const fresh = (): Mote => ({ x: 0, y: 0, r: 0, a: 0, len: 0, tone: 0 });
const TIMES = [0, 3.7, 19, 120, 999];

describe('terrain motes, stages 1-3', () => {
  it('y stays in the arena band, alpha is bounded, len is 0 and tone is 0 or 1', () => {
    const m = fresh();
    for (const stage of [1, 2, 3]) {
      // Stage 3 floats around a base inside 190..720 by up to 10 px sideways-wobble and 30 px of rise.
      const lo = stage === 3 ? 190 - 40 : 190;
      const hi = stage === 3 ? 720 + 10 : 720;
      for (let i = 0; i < MOTES; i++) {
        for (const t of TIMES) {
          mote(stage, i, t, m);
          expect(m.y).toBeGreaterThanOrEqual(lo);
          expect(m.y).toBeLessThanOrEqual(hi);
          expect(m.a).toBeGreaterThanOrEqual(0);
          expect(m.a).toBeLessThanOrEqual(0.75);
          expect(m.len).toBe(0);
          expect([0, 1]).toContain(m.tone);
          expect(m.r).toBeGreaterThan(0);
        }
      }
    }
  });

  it('is deterministic: same inputs give the same mote, even into a dirty output', () => {
    for (const stage of [1, 2, 3]) {
      const a = fresh();
      const b: Mote = { x: 9, y: 9, r: 9, a: 9, len: 9, tone: 1 };
      mote(stage, 5, 42.5, a);
      mote(stage, 5, 42.5, b);
      expect(b).toEqual(a);
    }
  });

  it('stages differ and motes move with time', () => {
    const a = fresh();
    const b = fresh();
    mote(1, 3, 10, a);
    mote(2, 3, 10, b);
    expect([a.x, a.y]).not.toEqual([b.x, b.y]);
    mote(1, 3, 25, b);
    expect(b.y).not.toBe(a.y);
  });
});
