import { describe, expect, it } from 'vitest';
import { LUMINANCE_SIM_ON, Weather, WEATHER_ELEMENTS } from '@core/index';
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
  it('says the hour is scenery while no hour changes a fight', () => {
    expect(LUMINANCE_SIM_ON).toBe(false);
    for (let i = 0; i <= 8; i++) expect(tourHour(i, i === 8 ? 'void' : 'fire').hint).toContain('(scenery only)');
  });
  it('is deterministic', () => {
    expect(tourHour(3, 'air')).toEqual(tourHour(3, 'air'));
  });
});
