import { describe, expect, it } from 'vitest';
import { SLOT_LABEL_BOOST_MAX, cooldownProgress, fitIcon } from './action-bar-layout';

describe('SLOT_LABEL_BOOST_MAX', () => {
  it('is pinned at 1.8', () => {
    expect(SLOT_LABEL_BOOST_MAX).toBe(1.8);
  });
});

describe('action-bar-layout', () => {
  it('fitIcon centres a wide frame in a square', () => {
    expect(fitIcon(100, 50, 40)).toEqual({ w: 40, h: 20, dx: 0, dy: 10 });
  });
  it('cooldownProgress is 1 when ready and rises while cooling', () => {
    expect(cooldownProgress(10, 10, 50)).toBe(1);
    expect(cooldownProgress(0, 50, 49)).toBe(0);
    expect(cooldownProgress(25, 50, 49)).toBeCloseTo(0.5);
  });
  it('cooldownProgress edge cases: no cooldown, negative cooldown, overdue, far from ready', () => {
    expect(cooldownProgress(5, 10, 0)).toBe(1);
    expect(cooldownProgress(5, 10, -3)).toBe(1);
    expect(cooldownProgress(20, 10, 50)).toBe(1);
    expect(cooldownProgress(0, 100, 10)).toBe(0);
  });
});
