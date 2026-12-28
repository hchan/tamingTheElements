// The Sun burns Snag ropes and the Rain puts out burning only at the moment of the call: a fight can burn and rope again
// while the weather is still up, and the Guide cards say so (versus-options-and-weather-true-1228).
import { describe, expect, it } from 'vitest';
import {
  ARCADE_T, ARCADE_TEAM_BASE, ArcadeT, Cmd, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, StatusId, Weather, WEATHER_CHARGE_FULL,
  characterId, createMatch, createRenderView, step, type Command, type RenderView, type SimWorld,
} from '@core/index';
import { weatherCards } from './guide-data';

/** `p1` calls its weather, then `p2` in front of it attacks; true when `hurt` holds of `p1` while that weather is still up. */
function hurtUnder(p1: string, p2: string, weather: number, hurt: (view: RenderView) => boolean, attack: Command): boolean {
  const world: SimWorld = createMatch({
    simVersion: SIM_VERSION, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true, withWeather: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 0 }], p2: [{ character: characterId(p2), xp: 0 }],
  });
  const view = createRenderView(world);
  for (let i = 0; i <= ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + 0 * ARCADE_T + ArcadeT.weatherCharge] = WEATHER_CHARGE_FULL;
  step(world, [Cmd.weather, 0]);
  if (view.arcade()?.weather !== weather) throw new Error(`weather ${String(weather)} was not called`);
  for (let t = 0; t < 400; t++) {
    s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
    s.x[1] = 420; s.y[1] = 300; s.dir[1] = 4;
    step(world, [0, t % 40 < 2 ? attack : 0]);
    if (view.arcade()?.weather !== weather) return false;
    if (hurt(view)) return true;
  }
  return false;
}

const burning = (view: RenderView): boolean => {
  let has = false;
  view.forEachStatus(0, (x) => {
    if (x.id === StatusId.burning) has = true;
  });
  return has;
};
const roped = (view: RenderView): boolean => view.arcade()?.rooted(0) === true;

const extra = (id: string): string => weatherCards().find((c) => c.id === id)?.extra ?? '';

describe('what a weather does once, as it is called', () => {
  it('a fire shot still burns under the Rain, and the Rain card says the dousing is at the call', () => {
    expect(hurtUnder('morblass', 'sindarosa', Weather.rain, burning, Cmd.primary)).toBe(true);
    expect(extra('rain')).toBe('Puts out all burning as it is called.');
  });
  it('a rope still holds under the Sun, and the Sun card says the burning of ropes is at the call', () => {
    expect(hurtUnder('sindarosa', 'treenoc', Weather.sun, roped, Cmd.primary)).toBe(true);
    expect(extra('sun')).toBe('Burns every Snag rope as it is called.');
  });
});
