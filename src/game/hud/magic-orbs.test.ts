import { describe, expect, it } from 'vitest';
import { magicOrbs } from './magic-orbs';

describe('magicOrbs', () => {
  it.each([
    [0, 0, 0],
    [999, 0, 0.999],
    [1000, 1, 0],
    [1500, 1, 0.5],
    [3000, 3, 0],
  ])('value %i -> %i orbs, partial %f', (v, orbs, partial) => {
    const m = magicOrbs(v);
    expect(m.orbs).toBe(orbs);
    expect(m.partial).toBeCloseTo(partial, 6);
  });

  it('clamps below 0 and above the cap', () => {
    expect(magicOrbs(-50)).toEqual({ orbs: 0, partial: 0 });
    expect(magicOrbs(9000)).toEqual({ orbs: 3, partial: 0 });
  });

  it('treats non-finite as empty', () => {
    expect(magicOrbs(Number.NaN)).toEqual({ orbs: 0, partial: 0 });
  });
});
