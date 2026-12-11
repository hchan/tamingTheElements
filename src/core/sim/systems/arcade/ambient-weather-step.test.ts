import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW, WEATHER_A_LENGTH, WeatherA } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { AMBIENT_BLEND_FULL, AMBIENT_MAX_TICKS, AMBIENT_POOL, AmbientKind, ambientAt } from './ambient-weather';
import { ambientWeatherOf } from './ambient-weather-step';
import { skipIntro } from './round-testkit';

const STAGE = ARCADE_WORLD_BASE + ArcadeW.stage;

function duel(weather: boolean, seed: number, stage: number): SimWorld {
  const setup: MatchSetup = {
    simVersion: 151, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withWeather: weather }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  w.state.arcade[STAGE] = stage;
  return w;
}

/** Kind, prev and blend each tick for `n` ticks, flattened. */
function trace(seed: number, stage: number, n: number): number[] {
  const w = duel(true, seed, stage);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    w.state.arcade[STAGE] = stage; // hold the stage (a terrain swap would change it)
    step(w, [0, 0]);
    const a = ambientWeatherOf(w.state);
    out.push(a.kind, a.prev, a.blend);
  }
  return out;
}

const TICKS = AMBIENT_MAX_TICKS * 3 + 200;

describe('ambient weather schedule in the sim (dark, withWeather)', () => {
  it('is empty with the flag off and sized with it on', () => {
    expect(duel(false, 5, 2).state.weather.length).toBe(0);
    expect(duel(true, 5, 2).state.weather.length).toBe(WEATHER_A_LENGTH);
    expect(ambientWeatherOf(duel(false, 5, 2).state)).toEqual({ kind: 0, prev: 0, blend: AMBIENT_BLEND_FULL });
  });

  it('same seed gives the same schedule, a different seed differs', () => {
    expect(trace(7, 2, TICKS)).toEqual(trace(7, 2, TICKS));
    expect(trace(7, 2, TICKS)).not.toEqual(trace(8, 2, TICKS));
  });

  it('changes at plausible intervals and stays in range', () => {
    for (const stage of [1, 2, 3, 4]) {
      const t = trace(11, stage, TICKS);
      const pool = AMBIENT_POOL[stage] ?? [];
      let changes = 0;
      let last = -1;
      for (let i = 0; i < TICKS; i++) {
        const kind = t[i * 3] ?? -1;
        const blend = t[i * 3 + 2] ?? -1;
        expect(kind === AmbientKind.clear || pool.includes(kind)).toBe(true);
        expect(blend).toBeGreaterThanOrEqual(0);
        expect(blend).toBeLessThanOrEqual(AMBIENT_BLEND_FULL);
        if (kind !== last) {
          changes++;
          last = kind;
        }
      }
      // Spells last 1000 to 2000 ticks (first one 750 to 1500): over about 6200 ticks there are a few, never one per few ticks.
      expect(changes).toBeGreaterThanOrEqual(2);
      expect(changes).toBeLessThanOrEqual(8);
    }
  });

  it('reads the pure schedule at the game tick', () => {
    const w = duel(true, 13, 4);
    for (let i = 0; i < 60; i++) {
      step(w, [0, 0]);
      const g = w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] ?? 0;
      expect(ambientWeatherOf(w.state)).toEqual(ambientAt(4, 13, g));
    }
    expect(w.state.weather[WeatherA.stage]).toBe(4);
  });

  it('combat is identical with the flag off and on', () => {
    const a = duel(false, 21, 1);
    const b = duel(true, 21, 1);
    for (let i = 0; i < 400; i++) {
      step(a, [i % 7 === 0 ? 1 : 0, 0]);
      step(b, [i % 7 === 0 ? 1 : 0, 0]);
    }
    // The world block carries the flag bits, so compare everything combat touches rather than the whole hash.
    for (const f of ['x', 'y', 'hp', 'status', 'teams', 'abil', 'arcade', 'rng'] as const) expect(Array.from(b.state[f])).toEqual(Array.from(a.state[f]));
  });
});
