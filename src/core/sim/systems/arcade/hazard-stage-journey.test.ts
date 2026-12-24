import { describe, expect, it } from 'vitest';
import { HAZARD_ACTIVE_TICKS, Weather, hazardWarnTicks } from '../../../data/arcade';
import { Cmd } from '../../commands';
import { ARCADE_WORLD_BASE, ArcadeW, HAZARD_BASE, HazardF } from '../../state';
import { step } from '../../step';
import { hazardOf } from './hazard';
import { chargedWeather } from './round-testkit';
import { stageOf } from './terrain';
import { AIR, EARTH, FIRE, IDLE, K, WATER, duel, of, run } from './terrain-testkit';

// The e2e journey of stage-hazards / hazard-foe-overlap / weather-particles on the headless sim (e2e-trophy-move-hazards-weather-1223):
// the hero of an element calls its weather, the stage swaps, the stage's hazard warns, strikes and ends, the weather ends.
const HZ = (f: number): number => ARCADE_WORLD_BASE + HAZARD_BASE + f;
const WEATHER_BY_STAGE = [0, Weather.sun, Weather.rain, Weather.sandstorm, Weather.gale];
const CASES: ReadonlyArray<readonly [string, string, number]> = [
  ['fire', 'sindarosa', FIRE], ['water', 'curomo', WATER], ['earth', 'rokcore', EARTH], ['air', 'echo', AIR],
];

describe.each(CASES)('the %s hero weather journey', (_element, hero, stage) => {
  it('swaps to its stage, warns that hazard HAZARD_FIRST_TICKS into the fight, strikes and ends; the weather ends later', () => {
    const w = duel(hero, 'pax');
    chargedWeather(w);
    const cast = step(w, [Cmd.weather, 0]);
    expect(of(cast, K.weatherChanged)).toMatchObject([{ weather: WEATHER_BY_STAGE[stage] }]);
    let ticks = 1;
    const events = [...cast];
    for (; ticks < 1000 && of(events, K.hazardWarn).length === 0; ticks++) events.push(...step(w, IDLE));
    expect(stageOf(w.state)).toBe(stage);
    expect(of(events, K.hazardWarn)).toMatchObject([{ hazard: stage, ticks: hazardWarnTicks(stage) }]);
    expect(ticks).toBe(401); // literal: the e2e polled for the warning 400 ticks in (HAZARD_FIRST_TICKS)
    expect(hazardOf(w.state)).toEqual({ kind: stage, active: false });
    expect(w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.weather]).toBe(WEATHER_BY_STAGE[stage]);
    // A fighter standing in the lane does not cancel or delay the warning (hazard-foe-overlap.spec).
    const a = w.state.arcade;
    w.state.x[1] = Math.trunc((a[HZ(HazardF.x)] ?? 0) + (a[HZ(HazardF.w)] ?? 0) / 2);
    w.state.y[1] = Math.trunc((a[HZ(HazardF.y)] ?? 0) + (a[HZ(HazardF.h)] ?? 0) / 2);
    run(w, hazardWarnTicks(stage) - 1);
    expect(hazardOf(w.state)).toEqual({ kind: stage, active: false });
    expect(of(run(w, 1), K.hazardStrike)).toMatchObject([{ hazard: stage }]);
    run(w, HAZARD_ACTIVE_TICKS[stage] ?? 0);
    expect(hazardOf(w.state).kind).toBe(0);
    run(w, 500); // the weather (WEATHER_TICKS 500) is over by here, whatever the hazard did
    // The weather lasts WEATHER_TICKS from the cast and then ends (weather-particles.spec: kind 0 after the fade).
    expect(a[ARCADE_WORLD_BASE + ArcadeW.weather]).toBe(0);
  });
});
