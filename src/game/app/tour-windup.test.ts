import { describe, expect, it } from 'vitest';
import { WINDUP_TICKS } from './tour-match';
import { windupLook } from './tour-windup';

describe('windupLook (Tour stage 1 wind-up cue)', () => {
  it('is hidden with no wind-up left and visible for every wind-up tick', () => {
    expect(windupLook(0).alpha).toBe(0);
    for (let l = 1; l <= WINDUP_TICKS; l++) expect(windupLook(l).alpha).toBeGreaterThan(0);
  });
  it('gathers: the ring brightens and shrinks as the rush nears', () => {
    expect(windupLook(1).alpha).toBeGreaterThan(windupLook(WINDUP_TICKS).alpha);
    expect(windupLook(1).radius).toBeLessThan(windupLook(WINDUP_TICKS).radius);
  });
  it('reduced motion holds a steady ring', () => {
    expect(windupLook(1, true)).toEqual(windupLook(WINDUP_TICKS, true));
  });
});
