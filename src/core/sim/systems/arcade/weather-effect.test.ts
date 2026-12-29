import { describe, expect, it } from 'vitest';
import { OtKind, Weather, WEATHER_EFFECTS_ENABLED, WEATHER_RAIN_BURN_TRIM_EVERY } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW, WeatherA } from '../../state';
import type { SimWorld } from '../../world';
import { StatusField, StatusId, statusBase, statusSlot } from '../status';
import { AmbientKind } from './ambient-weather';
import { applyOt, overTimeSystem } from './over-time';
import { skipIntro } from './round-testkit';

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 151, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true, withWeather: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  return skipIntro(createMatch(setup));
}

/** Applies burning or venom to id 1, forces the weather kind and the clock, runs the system once; returns the change in the end tick. */
function expireDelta(kind: number, effects: boolean, onTrimTick = true, venom = false, called: number = Weather.none): number {
  const w = duel();
  const s = w.state;
  applyOt(w, new EventSink(now(s)), 0, 1, venom ? OtKind.venom : OtKind.burning);
  const sid = venom ? StatusId.venom : StatusId.burning;
  const b = statusBase(1, statusSlot(s, 1, sid));
  const before = s.status[b + StatusField.expire] ?? 0;
  const trim = WEATHER_RAIN_BURN_TRIM_EVERY;
  const t = now(s) + trim * 2;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] = t - (t % trim) + (onTrimTick ? 0 : 1);
  s.weather[WeatherA.kind] = kind;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.weather] = called;
  overTimeSystem(w, 0, new EventSink(now(s)), effects);
  return (s.status[b + StatusField.expire] ?? 0) - before;
}

describe('weather effect: rain shortens burning (dark, WEATHER_EFFECTS_ENABLED)', () => {
  it('ships on', () => {
    expect(WEATHER_EFFECTS_ENABLED).toBe(true);
  });
  it('flag on: rain trims burning by one tick on a trim tick only', () => {
    expect(expireDelta(AmbientKind.rain, true)).toBe(-1);
    expect(expireDelta(AmbientKind.rain, true, false)).toBe(0);
  });
  it('flag on: other kinds change nothing, and only burning is trimmed', () => {
    for (const k of [AmbientKind.clear, AmbientKind.storm, AmbientKind.heatHaze, AmbientKind.wind]) expect(expireDelta(k, true)).toBe(0);
    expect(expireDelta(AmbientKind.rain, true, true, true)).toBe(0);
  });
  it('flag off: rain changes nothing', () => {
    expect(expireDelta(AmbientKind.rain, false)).toBe(0);
  });
});

describe('a called weather replaces the sky (never stacks)', () => {
  it('the sky rain does not trim burning while any called weather shows', () => {
    for (const called of [Weather.sun, Weather.rain, Weather.sandstorm, Weather.gale, Weather.eclipse]) {
      expect(expireDelta(AmbientKind.rain, true, true, false, called)).toBe(0);
    }
  });
  it('the sky rain still trims burning with no called weather', () => {
    expect(expireDelta(AmbientKind.rain, true, true, false, Weather.none)).toBe(-1);
  });
});
