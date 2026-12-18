import { describe, expect, it } from 'vitest';
import { AmbientKind } from '../sim/systems/arcade/ambient-weather';
import { AMBIENT_EFFECTS, weatherEffectRow } from './ambient-effects';
import { WEATHER_RAIN_BURN_TRIM_EVERY, WEATHER_WIND_DRIFT_EVERY } from './arcade';

const ZERO = { burnTrimEvery: 0, projectileDriftEvery: 0 };

describe('ambient effect rows, exact contents', () => {
  it('only rain and wind have effects, each exactly one non-zero field', () => {
    for (const k of Object.values(AmbientKind)) {
      if (k === AmbientKind.rain) expect(AMBIENT_EFFECTS[k]).toEqual({ burnTrimEvery: WEATHER_RAIN_BURN_TRIM_EVERY, projectileDriftEvery: 0 });
      else if (k === AmbientKind.wind) expect(AMBIENT_EFFECTS[k]).toEqual({ burnTrimEvery: 0, projectileDriftEvery: WEATHER_WIND_DRIFT_EVERY });
      else expect(AMBIENT_EFFECTS[k]).toEqual(ZERO);
    }
  });

  it('a cast weather alone (ambient clear) takes effect, and a zero cast falls back to ambient', () => {
    expect(weatherEffectRow(AmbientKind.clear, AmbientKind.rain)).toEqual(AMBIENT_EFFECTS[AmbientKind.rain]);
    expect(weatherEffectRow(AmbientKind.wind, 0)).toEqual(AMBIENT_EFFECTS[AmbientKind.wind]);
    expect(weatherEffectRow(AmbientKind.wind)).toEqual(AMBIENT_EFFECTS[AmbientKind.wind]);
  });

  it('a cast of a no-effect kind still replaces an effectful ambient row', () => {
    expect(weatherEffectRow(AmbientKind.rain, AmbientKind.storm)).toEqual(ZERO);
    expect(weatherEffectRow(AmbientKind.wind, AmbientKind.fog)).toEqual(ZERO);
    expect(weatherEffectRow(AmbientKind.rain, AmbientKind.heatHaze)).toEqual(ZERO);
  });

  it('unknown or negative kinds have no effect, and an unknown cast does not fall back to ambient', () => {
    expect(weatherEffectRow(-1)).toEqual(ZERO);
    expect(weatherEffectRow(AmbientKind.rain, 99)).toEqual(ZERO);
    expect(weatherEffectRow(99, AmbientKind.rain)).toEqual(AMBIENT_EFFECTS[AmbientKind.rain]);
    expect(weatherEffectRow(AmbientKind.rain, -1)).toEqual(AMBIENT_EFFECTS[AmbientKind.rain]);
  });
});
