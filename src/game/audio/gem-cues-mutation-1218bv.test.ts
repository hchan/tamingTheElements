import { describe, expect, it } from 'vitest';
import { FIZZLE, PICKUP, gemCue } from './gem-cues';

describe('gem-cues exact values (1218bv)', () => {
  it('pickup table is pinned', () => {
    expect(PICKUP.fire.layers[0]).toEqual([4, 600, 2400, 180, 0.3]);
    expect(PICKUP.fire.layers[1]).toEqual([3, 330, 660, 200, 0.14, 40]);
    expect(PICKUP.water.layers).toEqual([[0, 1320, 1760, 150, 0.2], [0, 1760, 2349, 200, 0.14, 80]]);
    expect(PICKUP.earth.layers).toEqual([[0, 130, 98, 200, 0.5], [2, 196, 392, 160, 0.14, 50]]);
    expect(PICKUP.air.layers[1]).toEqual([1, 988, 1480, 160, 0.12, 60]);
    expect(PICKUP.air.layers[0]).toEqual([4, 1400, 3600, 180, 0.26]);
  });
  it('fizzle table is pinned', () => {
    expect(FIZZLE.fire.layers[0]).toEqual([4, 2400, 400, 260, 0.26]);
    expect(FIZZLE.fire.layers[1]).toEqual([3, 440, 110, 240, 0.1]);
    expect(FIZZLE.water.layers).toEqual([[0, 1760, 660, 280, 0.18], [0, 1320, 440, 260, 0.12, 90]]);
    expect(FIZZLE.earth.layers[0]).toEqual([0, 98, 49, 300, 0.45]);
    expect(FIZZLE.earth.layers[1]).toEqual([4, 700, 150, 180, 0.2, 30]);
    expect(FIZZLE.air.layers[0]).toEqual([4, 3200, 800, 300, 0.22]);
    expect(FIZZLE.air.layers[1]).toEqual([1, 1480, 520, 220, 0.1, 40]);
  });
  it('gemCue selects by kind and element', () => {
    expect(gemCue('fire', 'pickup')).toBe(PICKUP.fire);
    expect(gemCue('earth', 'fizzle')).toBe(FIZZLE.earth);
    expect(gemCue('water', 'pickup')).not.toBe(FIZZLE.water);
    expect(gemCue('void', 'pickup')).toBeUndefined();
    expect(gemCue('void', 'fizzle')).toBeUndefined();
  });
});
