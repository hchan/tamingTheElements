import { describe, expect, it } from 'vitest';
import { lum, lumRgb, ratio, ratioRgb } from './helpers/contrast';

describe('contrast helper', () => {
  it('black on white is 21 in either order', () => {
    expect(ratio('#000000', '#ffffff')).toBeCloseTo(21, 10);
    expect(ratio('#ffffff', '#000000')).toBeCloseTo(21, 10);
    expect(ratioRgb([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 10);
  });
  it('equal colours give 1', () => {
    expect(ratio('#1c1826', '#1c1826')).toBe(1);
  });
  it('luminance of white is 1 and black is 0', () => {
    expect(lum('#ffffff')).toBeCloseTo(1, 10);
    expect(lum('#000000')).toBe(0);
    expect(lumRgb([255, 255, 255])).toBeCloseTo(1, 10);
  });
  it('weights the channels per WCAG', () => {
    expect(lum('#ff0000')).toBeCloseTo(0.2126, 10);
    expect(lum('#00ff00')).toBeCloseTo(0.7152, 10);
    expect(lum('#0000ff')).toBeCloseTo(0.0722, 10);
  });
});
