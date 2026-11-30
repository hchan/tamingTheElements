import { describe, expect, it } from 'vitest';
import { lum, ratio } from '../../tools/assets/hero-floor-contrast';

describe('hero-floor-contrast helpers', () => {
  it('lum is 0 for black and 1 for white', () => {
    expect(lum(0, 0, 0)).toBe(0);
    expect(lum(255, 255, 255)).toBeCloseTo(1, 10);
  });
  it('ratio(white, black) is 21', () => {
    expect(ratio(lum(255, 255, 255), lum(0, 0, 0))).toBeCloseTo(21, 10);
  });
  it('ratio is symmetric and 1 for equal inputs', () => {
    expect(ratio(0.2, 0.7)).toBe(ratio(0.7, 0.2));
    expect(ratio(0.3, 0.3)).toBe(1);
  });
});
