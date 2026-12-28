import { describe, expect, it } from 'vitest';
import { Weather, WEATHER_WIND_DRIFT_EVERY } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { createMatch } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW, EntityFlag, EntityKind, WeatherA, type SimState } from '../../state';
import { AmbientKind } from './ambient-weather';
import { stepAmbientWeather } from './ambient-weather-step';
import { skipIntro } from './round-testkit';

function setup(seed: number): { s: SimState; id: number } {
  const w = skipIntro(createMatch({
    simVersion: 151, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withWeather: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = w.state;
  const id = 40;
  s.kind[id] = EntityKind.projectile;
  s.flags[id] = EntityFlag.alive;
  s.x[id] = 100;
  return { s, id };
}

/** Change in projectile x after one weather step at (or just after) a drift tick with the given kind. */
function dx(seed: number, kind: number, effects: boolean, onDrift = true, called: number = Weather.none): number {
  const { s, id } = setup(seed);
  const e = WEATHER_WIND_DRIFT_EVERY;
  const t = now(s) + e * 2;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] = t - (t % e) + (onDrift ? 0 : 1);
  s.weather[WeatherA.kind] = kind;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.weather] = called;
  stepAmbientWeather(s, effects);
  return (s.x[id] ?? 0) - 100;
}

describe('weather effect: wind drifts projectiles (dark, WEATHER_EFFECTS_ENABLED)', () => {
  it('flag on: wind pushes one pixel on a drift tick only, direction from the seed parity', () => {
    expect(dx(8, AmbientKind.wind, true)).toBe(1);
    expect(dx(9, AmbientKind.wind, true)).toBe(-1);
    expect(dx(8, AmbientKind.wind, true, false)).toBe(0);
  });
  it('flag on: other kinds change nothing', () => {
    for (const k of [AmbientKind.clear, AmbientKind.rain, AmbientKind.lightning]) expect(dx(8, k, true)).toBe(0);
  });
  it('flag off: wind changes nothing', () => {
    expect(dx(8, AmbientKind.wind, false)).toBe(0);
  });
});

describe('a called weather replaces the sky (never stacks)', () => {
  it('the sky wind does not drift a shot while any called weather shows', () => {
    for (const called of [Weather.sun, Weather.rain, Weather.sandstorm, Weather.gale, Weather.eclipse]) {
      expect(dx(8, AmbientKind.wind, true, true, called)).toBe(0);
    }
  });
  it('the sky wind still drifts a shot with no called weather', () => {
    expect(dx(8, AmbientKind.wind, true, true, Weather.none)).toBe(1);
  });
});
