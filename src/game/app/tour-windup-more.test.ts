import { describe, expect, it } from 'vitest';
import { WINDUP_TICKS } from './tour-match';
import { windupLook } from './tour-windup';

describe('windupLook exact values', () => {
  it('first wind-up tick: dim, widest ring', () => {
    const l = windupLook(WINDUP_TICKS);
    expect(l.alpha).toBeCloseTo(0.25, 10);
    expect(l.radius).toBeCloseTo(90, 10);
  });

  it('last wind-up tick: nearly full alpha, tightest ring', () => {
    const l = windupLook(1);
    expect(l.alpha).toBeCloseTo(0.25 + 0.65 * (1 - 1 / WINDUP_TICKS), 10);
    expect(l.radius).toBeCloseTo(40 + 50 / WINDUP_TICKS, 10);
  });

  it('mid wind-up interpolates linearly', () => {
    const half = windupLook(WINDUP_TICKS / 2);
    expect(half.alpha).toBeCloseTo(0.25 + 0.65 * 0.5, 10);
    expect(half.radius).toBeCloseTo(65, 10);
  });

  it('values beyond the wind-up length clamp to the first-tick look', () => {
    expect(windupLook(WINDUP_TICKS * 3)).toEqual(windupLook(WINDUP_TICKS));
    expect(windupLook(WINDUP_TICKS + 1).radius).toBe(90);
  });

  it('zero and negative left are hidden with a zero radius, reduced or not', () => {
    expect(windupLook(0)).toEqual({ alpha: 0, radius: 0 });
    expect(windupLook(-3)).toEqual({ alpha: 0, radius: 0 });
    expect(windupLook(0, true)).toEqual({ alpha: 0, radius: 0 });
    expect(windupLook(-1, true)).toEqual({ alpha: 0, radius: 0 });
  });

  it('reduced motion is a steady 0.7 alpha and 60 radius while a wind-up is left', () => {
    for (const left of [1, 7, WINDUP_TICKS, WINDUP_TICKS + 5]) expect(windupLook(left, true)).toEqual({ alpha: 0.7, radius: 60 });
  });

  it('alpha rises and radius falls strictly on every tick towards the rush', () => {
    for (let l = WINDUP_TICKS; l > 1; l--) {
      expect(windupLook(l - 1).alpha).toBeGreaterThan(windupLook(l).alpha);
      expect(windupLook(l - 1).radius).toBeLessThan(windupLook(l).radius);
    }
  });

  it('alpha stays within (0.25 .. 0.9) and never exceeds 1', () => {
    for (let l = 1; l <= WINDUP_TICKS; l++) {
      const a = windupLook(l).alpha;
      expect(a).toBeGreaterThanOrEqual(0.25);
      expect(a).toBeLessThan(0.9);
    }
  });
});
