import { WEATHER_RAIN_BURN_TRIM_EVERY, WEATHER_WIND_DRIFT_EVERY } from './arcade';

/**
 * Ambient weather effects table (ideas/brainstorm/dynamic-weather-during-match.md, D4). One row per ambient kind, indexed by the
 * `AmbientKind` int (0 clear, 1 heatHaze, 2 ashFall, 3 rain, 4 storm, 5 fog, 6 dust, 7 sandstorm, 8 wind, 9 lightning). Small
 * integers only; 0 means "no effect". Read only while `WEATHER_EFFECTS_ENABLED` (default false), so goldens and balance do not move.
 * A cast weather (an ability) replaces the ambient row while it is active, it never stacks (`weatherEffectRow`).
 */
export interface WeatherEffectRow {
  /** Every N ticks a burning status loses one tick of remaining time (0: never). */
  readonly burnTrimEvery: number;
  /** Every N ticks each projectile in flight drifts one pixel sideways (0: never). */
  readonly projectileDriftEvery: number;
}

const NONE: WeatherEffectRow = { burnTrimEvery: 0, projectileDriftEvery: 0 };

export const AMBIENT_EFFECTS: readonly WeatherEffectRow[] = [
  NONE, // clear
  NONE, // heatHaze
  NONE, // ashFall
  { burnTrimEvery: WEATHER_RAIN_BURN_TRIM_EVERY, projectileDriftEvery: 0 }, // rain
  NONE, // storm
  NONE, // fog
  NONE, // dust
  NONE, // sandstorm
  { burnTrimEvery: 0, projectileDriftEvery: WEATHER_WIND_DRIFT_EVERY }, // wind
  NONE, // lightning
];

/** The effect row in force: the cast weather's row when a cast is active (castKind > 0), else the ambient row; unknown kinds have none. */
export function weatherEffectRow(ambientKind: number, castKind: number = 0): WeatherEffectRow {
  return AMBIENT_EFFECTS[castKind > 0 ? castKind : ambientKind] ?? NONE;
}
