import { describe, expect, it } from 'vitest';
import { bracketLen, dangerAlpha, dashBox, dashEdge } from './danger-zone';

describe('danger-zone audit 1218ak', () => {
  it('alpha pulses in 3-tick steps then settles at the flash boundary', () => {
    expect(dangerAlpha(0, false)).toBe(1);
    expect(dangerAlpha(2, false)).toBe(1);
    expect(dangerAlpha(3, false)).toBe(0.7);
    expect(dangerAlpha(6, false)).toBe(1);
    expect(dangerAlpha(11, false)).toBe(0.7);
    expect(dangerAlpha(12, false)).toBe(0.55);
    expect(dangerAlpha(0, true)).toBe(0.55);
  });

  it('dashes: 14 on, 8 off, last one clipped, both axes', () => {
    expect(dashEdge(10, 5, 50, true)).toEqual([
      [10, 5, 24, 5],
      [32, 5, 46, 5],
      [54, 5, 60, 5],
    ]);
    expect(dashEdge(10, 5, 30, false)).toEqual([
      [10, 5, 10, 19],
      [10, 27, 10, 35],
    ]);
    expect(dashEdge(0, 0, 22, true)).toEqual([[0, 0, 14, 0]]);
    expect(dashEdge(0, 0, 0, true)).toEqual([]);
  });

  it('dashBox covers top, bottom, left, right in order', () => {
    expect(dashBox(0, 0, 14, 10)).toEqual([
      [0, 0, 14, 0],
      [0, 10, 14, 10],
      [0, 0, 0, 10],
      [14, 0, 14, 10],
    ]);
  });

  it('bracketLen clamps to 4 min, 22 max, third of short side', () => {
    expect(bracketLen(300, 300)).toBe(22);
    expect(bracketLen(300, 45)).toBe(15);
    expect(bracketLen(300, 6)).toBe(4);
    expect(bracketLen(60, 300)).toBe(20);
  });
});
