import { describe, expect, it } from 'vitest';
import { fitInBox } from './super-fit';

describe('fitInBox', () => {
  it('leaves a square frame as the box', () => {
    expect(fitInBox(512, 512, 300)).toEqual({ w: 300, h: 300 });
  });
  it('fits a wide frame by width', () => {
    expect(fitInBox(1600, 1000, 300)).toEqual({ w: 300, h: 187.5 });
  });
  it('fits a tall frame by height', () => {
    const r = fitInBox(700, 1000, 300);
    expect(r.h).toBe(300);
    expect(r.w).toBeCloseTo(210, 10);
  });
  it('keeps the frame aspect', () => {
    const r = fitInBox(1234, 987, 411);
    expect(r.w / r.h).toBeCloseTo(1234 / 987, 10);
  });
  it('guards zero, negative and non-finite sizes', () => {
    for (const [w, h] of [[0, 10], [10, 0], [0, 0], [-1, 5], [NaN, 5], [Infinity, 5]] as const) expect(fitInBox(w, h, 300)).toEqual({ w: 300, h: 300 });
  });
});
