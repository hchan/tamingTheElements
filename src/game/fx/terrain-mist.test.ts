import { describe, expect, it } from 'vitest';
import { MISTS, mist } from './terrain-ambient';

const WORLD_W = 1920;

describe('terrain mist banks', () => {
  it('reduced motion freezes x for every stage and bank, whatever the time', () => {
    for (const stage of [1, 2, 3, 4]) {
      for (let k = 0; k < MISTS; k++) {
        const x0 = mist(stage, k, 0, true).x;
        for (const t of [1, 33, 500, 12345]) expect(mist(stage, k, t, true).x).toBe(x0);
      }
    }
  });

  it('moving mist drifts, and a stage-specific period brings it back to the same x (wraps)', () => {
    const period = (stage: number): number => 1 / (stage === 4 ? 0.02 : stage === 2 ? 0.008 : 0.004);
    for (const stage of [1, 2, 3, 4]) {
      const a = mist(stage, 0, 0, false);
      expect(mist(stage, 0, 10, false).x).not.toBe(a.x);
      expect(mist(stage, 0, period(stage), false).x).toBeCloseTo(a.x, 6);
    }
  });

  it('x stays inside the wrapped band and size/y ranges hold per stage', () => {
    for (const stage of [1, 2, 3, 4]) {
      for (let k = 0; k < MISTS; k++) {
        for (const t of [0, 17, 91, 400, 2000]) {
          const b = mist(stage, k, t, false);
          expect(b.w).toBeGreaterThanOrEqual(380);
          expect(b.w).toBeLessThanOrEqual(700);
          expect(b.h).toBeGreaterThanOrEqual(70);
          expect(b.h).toBeLessThanOrEqual(140);
          expect(b.x).toBeGreaterThanOrEqual(-b.w / 2);
          expect(b.x).toBeLessThanOrEqual(WORLD_W + b.w / 2);
          if (stage === 1) {
            expect(b.y).toBeGreaterThanOrEqual(560);
            expect(b.y).toBeLessThanOrEqual(690);
          } else {
            expect(b.y).toBeGreaterThanOrEqual(250);
            expect(b.y).toBeLessThanOrEqual(670);
          }
        }
      }
    }
  });

  it('is deterministic, and y, w and h do not depend on time', () => {
    const a = mist(3, 2, 77, false);
    expect(mist(3, 2, 77, false)).toEqual(a);
    const b = mist(3, 2, 5, false);
    expect([b.y, b.w, b.h]).toEqual([a.y, a.w, a.h]);
  });
});
