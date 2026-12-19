import { describe, expect, it } from 'vitest';
import { DISPLAY_SCALE } from '@core/index';
import { canvasFraction } from './display-scale';

describe('canvasFraction audit 1218j', () => {
  it('divides by Largest exactly and boundary values hit', () => {
    expect(canvasFraction(DISPLAY_SCALE.Medium)).toBeCloseTo(DISPLAY_SCALE.Medium / DISPLAY_SCALE.Largest, 12);
    expect(canvasFraction(DISPLAY_SCALE.Smallest)).toBeCloseTo(DISPLAY_SCALE.Smallest / DISPLAY_SCALE.Largest, 12);
    expect(canvasFraction(DISPLAY_SCALE.Largest * 2)).toBe(1);
    expect(canvasFraction(Number.MIN_VALUE)).toBeCloseTo(DISPLAY_SCALE.Smallest / DISPLAY_SCALE.Largest, 12);
  });
  it('non-finite and non-positive give exactly 1 (not clamped to min)', () => {
    expect(canvasFraction(Number.NEGATIVE_INFINITY)).toBe(1);
    expect(canvasFraction(-0.5)).toBe(1);
    expect(canvasFraction(0)).toBe(1);
    expect(canvasFraction(Number.NaN)).toBe(1);
  });
});
