import { describe, expect, it } from 'vitest';
import { WINDUP_TICKS } from './tour-match';
import { windupLook } from './tour-windup';

describe('windupLook (Tour stage 1 wind-up cue)', () => {
  it('is hidden with no wind-up left and visible for every wind-up tick', () => {
    expect(windupLook(0).alpha).toBe(0);
    expect(WINDUP_TICKS).toBe(15);
    expect(windupLook(1)).toEqual({ alpha: 0.8566666666666667, radius: 43.333333333333336 });
    expect(windupLook(WINDUP_TICKS)).toEqual({ alpha: 0.25, radius: 90 });
    for (let l = 1; l <= WINDUP_TICKS; l++) expect(windupLook(l).alpha).toBeGreaterThanOrEqual(0.25);
  });
  it('gathers: the ring brightens and shrinks as the rush nears', () => {
    expect(windupLook(1).alpha).toBeGreaterThan(windupLook(WINDUP_TICKS).alpha);
    expect(windupLook(1).radius).toBeLessThan(windupLook(WINDUP_TICKS).radius);
  });
  it('reduced motion holds a steady ring', () => {
    expect(windupLook(1, true)).toEqual(windupLook(WINDUP_TICKS, true));
  });
});
