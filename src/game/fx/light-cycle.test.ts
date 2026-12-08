import { describe, expect, it } from 'vitest';
import { HALF_CYCLE_TICKS, LIGHT_BLEND_FULL, LIGHT_CROSSFADE_TICKS, darkness, lightPhaseAt, lightTint } from './light-cycle';

describe('lightPhaseAt', () => {
  it('starts at day, settled', () => {
    expect(lightPhaseAt(7, 0)).toEqual({ phase: 'day', blend: LIGHT_BLEND_FULL });
  });
  it('flips at the half cycle and back at the full cycle', () => {
    expect(lightPhaseAt(7, HALF_CYCLE_TICKS - 1).phase).toBe('day');
    expect(lightPhaseAt(7, HALF_CYCLE_TICKS).phase).toBe('night');
    expect(lightPhaseAt(7, 2 * HALF_CYCLE_TICKS - 1).phase).toBe('night');
    expect(lightPhaseAt(7, 2 * HALF_CYCLE_TICKS).phase).toBe('day');
  });
  it('blend rises monotone 0..1000 through the crossfade', () => {
    let prev = -1;
    for (let i = 0; i <= LIGHT_CROSSFADE_TICKS; i++) {
      const b = lightPhaseAt(1, HALF_CYCLE_TICKS + i).blend;
      expect(b).toBeGreaterThanOrEqual(prev);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(LIGHT_BLEND_FULL);
      prev = b;
    }
    expect(lightPhaseAt(1, HALF_CYCLE_TICKS).blend).toBe(0);
    expect(lightPhaseAt(1, HALF_CYCLE_TICKS + LIGHT_CROSSFADE_TICKS).blend).toBe(LIGHT_BLEND_FULL);
  });
  it('is deterministic and clamps bad ticks to the opening', () => {
    expect(lightPhaseAt(3, 4321)).toEqual(lightPhaseAt(3, 4321));
    expect(lightPhaseAt(3, -5)).toEqual(lightPhaseAt(3, 0));
  });
});

describe('darkness and tint', () => {
  it('goes dark through the night crossfade, light through the day one', () => {
    expect(darkness(lightPhaseAt(1, 0), false)).toBe(0);
    expect(darkness(lightPhaseAt(1, HALF_CYCLE_TICKS), false)).toBe(0);
    expect(darkness(lightPhaseAt(1, HALF_CYCLE_TICKS + LIGHT_CROSSFADE_TICKS / 2), false)).toBe(LIGHT_BLEND_FULL / 2);
    expect(darkness(lightPhaseAt(1, 2 * HALF_CYCLE_TICKS), false)).toBe(LIGHT_BLEND_FULL);
  });
  it('reduced motion shows the settled phase with no easing', () => {
    expect(darkness(lightPhaseAt(1, HALF_CYCLE_TICKS + 10), true)).toBe(LIGHT_BLEND_FULL);
    expect(darkness(lightPhaseAt(1, 2 * HALF_CYCLE_TICKS + 10), true)).toBe(0);
  });
  it('mixes tint between day and night', () => {
    expect(lightTint(0).alpha).toBeCloseTo(0.05);
    expect(lightTint(LIGHT_BLEND_FULL).alpha).toBeCloseTo(0.32);
    expect(lightTint(LIGHT_BLEND_FULL).color).toBe(0x0c1440);
  });
});
