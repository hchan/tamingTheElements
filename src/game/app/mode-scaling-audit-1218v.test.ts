import { describe, expect, it } from 'vitest';
import { MODE_SCALING, SCALING_UNIT, scaleAmount, scalingPermille } from './mode-scaling';

describe('mode-scaling audit', () => {
  it('unit is 1000 and the table is read per mode and kind', () => {
    expect(SCALING_UNIT).toBe(1000);
    expect(scalingPermille('versus', 'heal')).toBe(MODE_SCALING.versus.heal);
    expect(scalingPermille('worldTour', 'damage')).toBe(MODE_SCALING.worldTour.damage);
  });
  it('floors, applies the permille of the right cell, and zeroes bad input', () => {
    const saved = structuredClone(MODE_SCALING) as Record<string, Record<string, number>>;
    const t = MODE_SCALING as unknown as Record<string, Record<string, number>>;
    try {
      Object.assign(t.worldTour ?? {}, { damage: 1500, heal: 500 });
      Object.assign(t.versus ?? {}, { damage: 250, heal: 2000 });
      expect(scaleAmount('worldTour', 'damage', 3)).toBe(4);
      expect(scaleAmount('worldTour', 'heal', 3)).toBe(1);
      expect(scaleAmount('versus', 'damage', 7)).toBe(1);
      expect(scaleAmount('versus', 'heal', 7)).toBe(14);
    } finally {
      for (const m of Object.keys(saved)) Object.assign(t[m] ?? {}, saved[m]);
    }
    expect(scaleAmount('versus', 'damage', 0)).toBe(0);
    expect(scaleAmount('versus', 'damage', -3)).toBe(0);
    expect(scaleAmount('versus', 'damage', Number.NaN)).toBe(0);
    expect(scaleAmount('versus', 'damage', Infinity)).toBe(0);
    expect(scaleAmount('versus', 'damage', 1)).toBe(1);
  });
});
