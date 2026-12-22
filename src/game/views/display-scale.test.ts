import { describe, expect, it } from 'vitest';
import { DISPLAY_SCALE, displayScaleOf } from './display-scale';

describe('display scale', () => {
  it('makes Zephra about 10-15% larger', () => {
    expect(DISPLAY_SCALE['zephra']).toBe(1.15);
    expect(displayScaleOf('zephra')).toBeGreaterThanOrEqual(1.1);
    expect(displayScaleOf('zephra')).toBeLessThanOrEqual(1.15);
  });
  it('draws the Wispera orb 1.5x (about 150 px, level with Sindarosa) so it holds its own beside Sindarosa (qa-r127)', () => {
    expect(displayScaleOf('wispera')).toBe(1.5);
  });
  it('leaves every other hero at 1', () => {
    for (const n of ['fiara', 'abyssor', 'treenoc']) expect(displayScaleOf(n)).toBe(1);
    expect(Object.keys(DISPLAY_SCALE)).toEqual(['zephra', 'wispera', 'ouroth']);
  });
  it('returns 1 for prototype keys and the empty name', () => {
    for (const n of ['constructor', 'toString', '']) expect(displayScaleOf(n)).toBe(1);
  });
});
