import { now } from '../../clock';
import { World as W, WeatherA, type SimState } from '../../state';
import { ambientInto } from './ambient-weather';
import { stageOf } from './terrain';

/**
 * Ambient weather, sim slice 2 (ideas/brainstorm/dynamic-weather-during-match.md, D3; flag `withWeather`, DARK: no gameplay
 * system reads it, so combat is identical on or off). Every tick the block `SimState.weather` is rewritten from the stage
 * element, the match seed and the game tick (a pure function, `ambientInto`), so a snapshot restore or a late join sees the
 * same value without any history. Writes into the existing Int32Array: no per-tick allocation. Does nothing when the block
 * is empty (flag off, Classic).
 */
export function stepAmbientWeather(s: SimState): void {
  const w = s.weather;
  if (w.length === 0) return;
  const stage = stageOf(s);
  w[WeatherA.stage] = stage;
  ambientInto(w, WeatherA.kind, stage, s.world[W.matchSeed] ?? 0, now(s));
}

/** The current ambient weather `{kind (AmbientKind int, 0 clear), prev, blend 0..1000}`; all clear when the block is empty. Read helper for later effect slices and the view. */
export function ambientWeatherOf(s: SimState): { readonly kind: number; readonly prev: number; readonly blend: number } {
  const w = s.weather;
  return { kind: w[WeatherA.kind] ?? 0, prev: w[WeatherA.prev] ?? 0, blend: w.length === 0 ? 1000 : (w[WeatherA.blend] ?? 1000) };
}
