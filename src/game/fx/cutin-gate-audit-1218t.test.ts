import { describe, expect, it } from 'vitest';
import { CUTIN_ALPHA, CUTIN_MS, CUTIN_SLIDE, cutinFlipX, cutinFrame, cutinUrl, shouldCutin } from './cutin-gate';

const o = { alpha: 0, dx: 0 };

describe('cutin-gate audit', () => {
  it('fades in over 120 ms and out over the last 180 ms, with a quadratic slide, mirrored by side', () => {
    expect(cutinFrame(60, false, 1, o)).toEqual({ alpha: CUTIN_ALPHA * 0.5, dx: CUTIN_SLIDE * 0.25 });
    expect(cutinFrame(60, false, -1, o).dx).toBe(-CUTIN_SLIDE * 0.25);
    expect(cutinFrame(120, false, 1, o)).toEqual({ alpha: CUTIN_ALPHA, dx: 0 });
    expect(cutinFrame(CUTIN_MS - 90, false, 1, o).alpha).toBeCloseTo(CUTIN_ALPHA * 0.5, 9);
    expect(cutinFrame(CUTIN_MS - 180, true, 1, o)).toEqual({ alpha: CUTIN_ALPHA, dx: 0 });
    expect(cutinFrame(CUTIN_MS + 50, false, 1, o).alpha).toBe(0);
  });

  it('writes into and returns the out object it is given', () => {
    const out = { alpha: -1, dx: -1 };
    expect(cutinFrame(0, false, 1, out)).toBe(out);
    expect(out).toEqual({ alpha: 0, dx: CUTIN_SLIDE });
  });

  it('adds exactly one slash between base and path', () => {
    expect(cutinUrl('/tte/', 'pax')).toBe('/tte/assets/img/cutin/pax.png');
    expect(cutinUrl('', 'pax')).toBe('/assets/img/cutin/pax.png');
  });

  it('gates unreleased and unknown heroes: an approved original needs no flag, an unknown hero never shows', () => {
    expect(shouldCutin(undefined, '?ff=roster24', true)).toBe(false);
    expect(shouldCutin('fiara', '?ff=roster24', true)).toBe(false);
    expect(shouldCutin('wispera', '', false)).toBe(true);
    expect(shouldCutin('nobody', '?ff=roster24', true)).toBe(false);
    expect(cutinFlipX(-1, 1)).toBe(false);
    expect(cutinFlipX(0, 1)).toBe(false);
    expect(cutinFlipX(0, -1)).toBe(false);
    expect(cutinFrame(30, true, 1, o).dx).toBe(0);
    expect(cutinFlipX(1, 1)).toBe(true);
  });
});
