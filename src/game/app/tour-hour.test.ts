import { describe, expect, it } from 'vitest';
import { LUMINANCE_FAVOURS, LUMINANCE_PHASES, LUMINANCE_SIM_ON, Weather, WEATHER_ELEMENTS, luminancePhaseIndexAt } from '@core/index';
import { tourHour } from './tour-hour';

describe('tourHour', () => {
  it('gives the eight playable stages distinct tints and hours', () => {
    const hours = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => tourHour(i, 'fire'));
    expect(new Set(hours.map((h) => h.tint)).size).toBe(8);
    expect(new Set(hours.map((h) => h.clock)).size).toBe(8);
  });
  it('names the favoured element in the hint', () => {
    for (let i = 0; i < 8; i++) {
      const h = tourHour(i, 'water');
      expect(h.hint).toContain(h.favours as string);
    }
  });
  it('makes the Void stage an eclipse with no favourite', () => {
    const h = tourHour(8, 'void');
    expect(h.favours).toBeUndefined();
    // The Eclipse weather does favour an element (void), so the card must not claim that none is favoured.
    expect(WEATHER_ELEMENTS[Weather.eclipse - 1]?.[0]).toBe('void');
    expect(h.hint).not.toContain('no element');
  });
  it('names the hour of the fight by default, and calls it scenery only with the day phase off', () => {
    expect(LUMINANCE_SIM_ON).toBe(true);
    for (let i = 0; i <= 8; i++) {
      const location = i === 8 ? 'void' : 'fire';
      expect(tourHour(i, location, 1)).toEqual(tourHour(i, location, 1, true));
      expect(tourHour(i, location, 1).hint).not.toContain('scenery');
      expect(tourHour(i, location, 1, false).hint).toContain('(scenery only)');
    }
  });
  it('is deterministic', () => {
    expect(tourHour(3, 'air')).toEqual(tourHour(3, 'air'));
  });
  it('with the day phase off ignores the fight seed', () => {
    for (let seed = 0; seed < 20; seed++) expect(tourHour(3, 'air', seed, false).label).toBe('Afternoon');
  });
  it('with the day phase on names the phase the fight starts in, at every stage, the Void too', () => {
    const labels = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const phase = LUMINANCE_PHASES[luminancePhaseIndexAt(0, seed)] ?? 'dawn';
      for (const [stage, location] of [[0, 'fire'], [5, 'water'], [8, 'void']] as const) {
        const h = tourHour(stage, location, seed, true);
        labels.add(h.label);
        expect(h.label.toLowerCase().replace(' ', '')).toBe(phase.toLowerCase());
        expect(h.favours).toBe(LUMINANCE_FAVOURS[phase]);
        expect(h.hint).toBe(`${h.label}: the ${LUMINANCE_FAVOURS[phase]} hour`);
      }
    }
    expect(labels.size).toBe(LUMINANCE_PHASES.length);
  });
});
