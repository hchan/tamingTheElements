import { describe, expect, it } from 'vitest';
import { AmbientKind } from '../sim/systems/arcade/ambient-weather';
import { AMBIENT_EFFECTS, weatherEffectRow } from './ambient-effects';
import { WEATHER_RAIN_BURN_TRIM_EVERY, WEATHER_WIND_DRIFT_EVERY } from './arcade';

describe('AMBIENT_EFFECTS', () => {
  it('has one row per ambient kind with small non-negative integers', () => {
    const kinds = Object.values(AmbientKind);
    expect(AMBIENT_EFFECTS).toHaveLength(kinds.length);
    for (const k of kinds) {
      const row = AMBIENT_EFFECTS[k];
      expect(Object.keys(row ?? {})).toHaveLength(2);
      for (const v of [row?.burnTrimEvery, row?.projectileDriftEvery]) {
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
  });
  it('rain trims burning and wind drifts projectiles with the existing constants; clear does nothing', () => {
    expect(WEATHER_RAIN_BURN_TRIM_EVERY).toBeGreaterThan(0);
    expect(WEATHER_WIND_DRIFT_EVERY).toBeGreaterThan(0);
    expect(weatherEffectRow(AmbientKind.rain).burnTrimEvery).toBe(WEATHER_RAIN_BURN_TRIM_EVERY);
    expect(weatherEffectRow(AmbientKind.wind).projectileDriftEvery).toBe(WEATHER_WIND_DRIFT_EVERY);
    expect(weatherEffectRow(AmbientKind.clear)).toEqual({ burnTrimEvery: 0, projectileDriftEvery: 0 });
    expect(weatherEffectRow(99)).toEqual({ burnTrimEvery: 0, projectileDriftEvery: 0 });
  });
  it('a cast weather replaces the ambient row instead of stacking', () => {
    expect(weatherEffectRow(AmbientKind.rain, AmbientKind.wind).burnTrimEvery).toBe(0);
    expect(weatherEffectRow(AmbientKind.rain, AmbientKind.wind).projectileDriftEvery).toBe(WEATHER_WIND_DRIFT_EVERY);
    expect(weatherEffectRow(AmbientKind.rain, 0).burnTrimEvery).toBe(WEATHER_RAIN_BURN_TRIM_EVERY);
  });
});
