import { describe, expect, it } from 'vitest';
import { TAU } from './tau';

describe('TAU', () => {
  it('is one full turn in radians', () => {
    expect(TAU).toBeCloseTo(6.283185307179586, 12);
    expect(TAU).toBe(Math.PI * 2);
  });

  it('makes quarter and half turns land on the unit circle axes', () => {
    expect(Math.cos(TAU / 2)).toBeCloseTo(-1, 12);
    expect(Math.sin(TAU / 4)).toBeCloseTo(1, 12);
    expect(Math.sin(TAU)).toBeCloseTo(0, 12);
  });
});
