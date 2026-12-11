import { describe, expect, it } from 'vitest';
import { MODE_SCALING, SCALING_UNIT, scaleAmount, scalingPermille } from './mode-scaling';

describe('mode scaling', () => {
  it('has a table for both modes and both kinds', () => {
    for (const m of ['worldTour', 'versus'] as const) {
      expect(Object.keys(MODE_SCALING[m]).sort()).toEqual(['damage', 'heal']);
    }
  });
  it('uses positive integer per-mille values', () => {
    for (const m of ['worldTour', 'versus'] as const) {
      for (const k of ['damage', 'heal'] as const) {
        const v = scalingPermille(m, k);
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThan(0);
      }
    }
  });
  it('looks up each mode independently', () => {
    expect(scalingPermille('worldTour', 'damage')).toBe(MODE_SCALING.worldTour.damage);
    expect(scalingPermille('versus', 'heal')).toBe(MODE_SCALING.versus.heal);
  });
  it('is neutral by default', () => {
    expect(scaleAmount('versus', 'damage', 40)).toBe((40 * MODE_SCALING.versus.damage) / SCALING_UNIT);
  });
  it('clamps non-positive amounts to 0', () => {
    expect(scaleAmount('worldTour', 'heal', -5)).toBe(0);
    expect(scaleAmount('worldTour', 'heal', 0)).toBe(0);
  });
  it('returns 0 for non-finite amounts', () => {
    expect(scaleAmount('versus', 'damage', NaN)).toBe(0);
    expect(scaleAmount('versus', 'damage', Infinity)).toBe(0);
  });
  it('floors to an integer', () => {
    expect(Number.isInteger(scaleAmount('versus', 'heal', 33))).toBe(true);
  });
});
