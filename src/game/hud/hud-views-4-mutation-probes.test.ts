import { describe, expect, it } from 'vitest';
import { cooldownSweep } from './action-bar-cooldown';
import { barGrain, benchPortraitRect, comboKey, HUD_GRAIN_LIGHT, HUD_INK } from './hud-math';

// Cases added after mutating constants and boundaries in the HUD helpers and seeing the sibling tests stay green.
describe('hud-math pinned values', () => {
  it('packs the hit count above the rounded damage in the combo key', () => {
    expect(comboKey(3, 12.4)).toBe(300012);
    expect(comboKey(0, 100000)).toBe(100000);
  });
  it('places a bench portrait 5 px left of its bar at a size 14 under the bench sprite', () => {
    expect(benchPortraitRect(0, 0)).toEqual({ x: 215, y: 24, size: 26 });
    expect(benchPortraitRect(1, 1)).toEqual({ x: 855, y: 53, size: 26 });
  });
  it('keeps the bar grain pattern: every third pixel, dark under hash 4, ash for 4 and 5, none above', () => {
    const f = barGrain({ y: 10, line: 6 }, [[0, 40]]);
    expect(f.map((p) => [p.x, p.y, p.color, p.alpha])).toEqual([
      [0, 7, HUD_INK, 0.35],
      [15, 9, HUD_GRAIN_LIGHT, 0.14],
      [18, 9, HUD_INK, 0.35],
      [36, 7, HUD_INK, 0.35],
      [39, 9, HUD_INK, 0.35],
    ]);
  });
});

describe('cooldown sweep octant edges', () => {
  it('starts each later leg at its own edge, not the one before', () => {
    expect(cooldownSweep(0.375, 0, 0, 40)).toEqual([20, 0, 20, 20, 40, 40, 0, 40, 0, 0]);
    expect(cooldownSweep(0.625, 0, 0, 40)).toEqual([20, 0, 20, 20, 0, 40, 0, 0]);
    expect(cooldownSweep(0.875, 0, 0, 40)).toEqual([20, 0, 20, 20, 0, 0]);
  });
});
