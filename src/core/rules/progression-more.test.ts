import { describe, expect, it } from 'vitest';
import { LEVEL_MULT } from '../math/lut.generated';
import { levelMult } from './progression';

describe('levelMult clamping and truncation', () => {
  const last = LEVEL_MULT.length - 1;
  it('clamps negative levels to the first entry', () => {
    expect(levelMult(-1)).toBe(LEVEL_MULT[0]);
    expect(levelMult(-100)).toBe(LEVEL_MULT[0]);
  });
  it('clamps levels past the table to the last entry (never undefined)', () => {
    expect(levelMult(last)).toBe(LEVEL_MULT[last]);
    expect(levelMult(last + 1)).toBe(LEVEL_MULT[last]);
    expect(levelMult(last + 50)).toBe(LEVEL_MULT[last]);
  });
  it('truncates fractional levels toward zero', () => {
    expect(levelMult(3.9)).toBe(LEVEL_MULT[3]);
    expect(levelMult(0.5)).toBe(LEVEL_MULT[0]);
    expect(levelMult(-0.5)).toBe(LEVEL_MULT[0]);
  });
});
