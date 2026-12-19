import { describe, expect, it } from 'vitest';
import { AmbientKind } from '../sim/systems/arcade/ambient-weather';
import { AMBIENT_EFFECTS, weatherEffectRow } from './ambient-effects';

const NONE = { burnTrimEvery: 0, projectileDriftEvery: 0 };

describe('ambient-effects mutation probes (1218cg)', () => {
  it('only rain and wind have effects, with exact rows', () => {
    for (const [name, k] of Object.entries(AmbientKind)) {
      if (k === AmbientKind.rain) expect(AMBIENT_EFFECTS[k]).toEqual({ burnTrimEvery: 25, projectileDriftEvery: 0 });
      else if (k === AmbientKind.wind) expect(AMBIENT_EFFECTS[k]).toEqual({ burnTrimEvery: 0, projectileDriftEvery: 5 });
      else expect(AMBIENT_EFFECTS[k], name).toEqual(NONE);
    }
  });
  it('a cast weather of 0 falls back to the ambient row, a positive cast wins', () => {
    expect(weatherEffectRow(AmbientKind.rain)).toEqual({ burnTrimEvery: 25, projectileDriftEvery: 0 });
    expect(weatherEffectRow(AmbientKind.rain, 0)).toEqual({ burnTrimEvery: 25, projectileDriftEvery: 0 });
    expect(weatherEffectRow(AmbientKind.wind, AmbientKind.rain)).toEqual({ burnTrimEvery: 25, projectileDriftEvery: 0 });
    expect(weatherEffectRow(AmbientKind.clear, AmbientKind.wind)).toEqual({ burnTrimEvery: 0, projectileDriftEvery: 5 });
  });
  it('a cast of clear (0) does not suppress ambient, a cast with no effect suppresses it', () => {
    expect(weatherEffectRow(AmbientKind.wind, AmbientKind.storm)).toEqual(NONE);
  });
  it('unknown kinds have no effect, for ambient and for cast', () => {
    expect(weatherEffectRow(99)).toEqual(NONE);
    expect(weatherEffectRow(AmbientKind.rain, 99)).toEqual(NONE);
    expect(weatherEffectRow(-1)).toEqual(NONE);
  });
});
