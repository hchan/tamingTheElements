import { describe, expect, it } from 'vitest';
import { hitRate } from './hit-variety';

describe('hitRate audit 1218l', () => {
  it('pins amount slope, clamps and the n cycle', () => {
    const c = (v: number, e: number): void => {
      expect(v).toBeCloseTo(e, 10);
    };
    c(hitRate(0, 4), 1.15);
    c(hitRate(100, 4), 1.0);
    c(hitRate(200, 4), 0.85);
    c(hitRate(500, 4), 0.85);
    c(hitRate(-50, 4), 1.15);
    c(hitRate(Number.NaN, 4), 1.15);
    c(hitRate(undefined, 0), 1.11);
    const cyc = [0, 1, 2, 3, 4, 5, 6].map((n) => hitRate(0, n));
    [1.11, 1.17, 1.13, 1.19, 1.15, 1.11, 1.17].forEach((e, i) => {
      c(cyc[i] as number, e);
    });
    c(hitRate(0, -1), 1.15);
    c(hitRate(0, Number.NaN), 1.11);
    c(hitRate(0, Number.POSITIVE_INFINITY), 1.11);
  });
});
