import { describe, expect, it } from 'vitest';
import { cooldownProgress, fitIcon } from './action-bar-layout';

describe('action-bar-layout', () => {
  it('fitIcon centres a wide frame in a square', () => {
    expect(fitIcon(100, 50, 40)).toEqual({ w: 40, h: 20, dx: 0, dy: 10 });
  });
  it('cooldownProgress is 1 when ready and rises while cooling', () => {
    expect(cooldownProgress(10, 10, 50)).toBe(1);
    expect(cooldownProgress(0, 50, 49)).toBe(0);
    expect(cooldownProgress(25, 50, 49)).toBeCloseTo(0.5);
  });
});
