import { describe, expect, it } from 'vitest';
import { LUMINANCE_PHASES, luminancePhaseIndexAt } from '@core/index';
import { HALF_CYCLE_TICKS, LIGHT_BLEND_FULL, LIGHT_CROSSFADE_TICKS, PHASE_DARKNESS, darkness, lightPhaseAt, lightTint, phaseDarkness } from './light-cycle';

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

describe('phaseDarkness (seeded day phase)', () => {
  /** The sky darkness of the phase the sim is in. */
  const simDark = (seed: number, tick: number): number => PHASE_DARKNESS[LUMINANCE_PHASES[luminancePhaseIndexAt(tick, seed)] ?? 'dawn'];

  it('is that of the phase the sim is in, for several seeds, at and around a phase change', () => {
    const opening = new Set<number>();
    for (const seed of [0, 1, 7, 99, 0xfedcba98]) {
      opening.add(phaseDarkness(seed, 0, false));
      for (const tick of [0, 749, 750, 1500]) expect(phaseDarkness(seed, tick, true), `seed ${String(seed)} tick ${String(tick)}`).toBe(simDark(seed, tick));
      for (const tick of [0, 749, 750 + LIGHT_CROSSFADE_TICKS]) expect(phaseDarkness(seed, tick, false)).toBe(simDark(seed, tick));
    }
    expect(opening.size).toBeGreaterThan(2);
  });

  it('eases from the phase before into the new one', () => {
    for (const seed of [0, 1, 7]) {
      const from = simDark(seed, 749);
      const to = simDark(seed, 750);
      expect(from).not.toBe(to);
      expect(phaseDarkness(seed, 750, false)).toBe(from);
      expect(phaseDarkness(seed, 750 + LIGHT_CROSSFADE_TICKS / 2, false)).toBe(from + Math.floor((to - from) / 2));
      expect(phaseDarkness(seed, 750 + LIGHT_CROSSFADE_TICKS, false)).toBe(to);
    }
  });
});
