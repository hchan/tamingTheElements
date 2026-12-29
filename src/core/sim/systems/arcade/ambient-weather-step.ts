import { weatherEffectRow } from '../../../data/ambient-effects';
import { WEATHER_EFFECTS_ENABLED } from '../../../data/arcade';
import { now } from '../../clock';
import { ARCADE_WORLD_BASE, ArcadeW, EntityFlag, EntityKind, MAX_ENTITIES, World as W, WeatherA, type SimState } from '../../state';
import { ambientInto } from './ambient-weather';
import { stageOf } from './terrain';

/**
 * Ambient weather, sim slice 2 (ideas/done/dynamic-weather-during-match.md, D3; flag `withWeather`, DARK: no gameplay
 * system reads it unless `WEATHER_EFFECTS_ENABLED`, so combat is identical on or off). Every tick the block `SimState.weather` is rewritten from the stage
 * element, the match seed and the game tick (a pure function, `ambientInto`), so a snapshot restore or a late join sees the
 * same value without any history. Writes into the existing Int32Array: no per-tick allocation. Does nothing when the block
 * is empty (flag off, Classic).
 */
export function stepAmbientWeather(s: SimState, effects: boolean = WEATHER_EFFECTS_ENABLED): void {
  const w = s.weather;
  if (w.length === 0) return;
  if (effects && !weatherCalled(s)) windDrift(s);
  const stage = stageOf(s);
  w[WeatherA.stage] = stage;
  ambientInto(w, WeatherA.kind, stage, s.world[W.matchSeed] ?? 0, now(s));
}

/** True while a called (cast) weather shows: it replaces the sky, so the sky's own rain and wind do nothing (never stacked). */
export function weatherCalled(s: SimState): boolean {
  return (s.arcade[ARCADE_WORLD_BASE + ArcadeW.weather] ?? 0) !== 0;
}

/**
 * Weather effect (dark, WEATHER_EFFECTS_ENABLED): in wind (the kind stored by the previous tick), on every WEATHER_WIND_DRIFT_EVERY-th
 * tick each live projectile is pushed one pixel sideways, toward +x on an even match seed and -x on an odd one. Integer, no RNG.
 */
function windDrift(s: SimState): void {
  const every = weatherEffectRow(s.weather[WeatherA.kind] ?? 0).projectileDriftEvery;
  if (every <= 0 || now(s) % every !== 0) return;
  const dx = ((s.world[W.matchSeed] ?? 0) & 1) === 0 ? 1 : -1;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (s.kind[id] !== EntityKind.projectile || ((s.flags[id] ?? 0) & EntityFlag.alive) === 0) continue;
    s.x[id] = (s.x[id] ?? 0) + dx;
  }
}

/** The current ambient weather `{kind (AmbientKind int, 0 clear), prev, blend 0..1000}`; all clear when the block is empty. Read helper for later effect slices and the view. */
export function ambientWeatherOf(s: SimState): { readonly kind: number; readonly prev: number; readonly blend: number } {
  const w = s.weather;
  return { kind: w[WeatherA.kind] ?? 0, prev: w[WeatherA.prev] ?? 0, blend: w.length === 0 ? 1000 : (w[WeatherA.blend] ?? 1000) };
}
