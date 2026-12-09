import {
  ARCADE_T,
  ARCADE_TEAM_BASE,
  ARCADE_WORLD_BASE,
  ArcadeT,
  ArcadeW,
  SimEventKind,
  WEATHER_TICKS,
  World,
  type SimEvent,
  type SimWorld,
} from '@core/index';
import type { ArenaProbe } from '../platform/test-hook';
import type { ArenaLaunch } from './launch';

type SetterProbeKeys = 'setMeter' | 'setRoundsWon' | 'setWeatherCharge' | 'setWeather' | 'grantStatus';

/** The slice of the arena probe context the test-only setters need (ArenaProbeContext satisfies it). */
export interface SetterProbeContext {
  world: SimWorld;
  launch: () => ArenaLaunch | undefined;
  rounds: () => ((events: readonly SimEvent[]) => void) | undefined;
}

/** Dev/test-only setters of the `__TTE__.arena` probe: each invalidates the replay recorder, then writes sim state. */
export function setterProbe(c: SetterProbeContext): Pick<ArenaProbe, SetterProbeKeys> {
  const { world } = c;
  return {
    setMeter: (team, value) => {
      c.launch()?.recorder?.invalidate();
      world.state.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.meter] = value;
    },
    setRoundsWon: (won0, won1) => {
      // Dev/test only (the hook is dropped from production): lets a test reach the 2-2 draw that starts sudden death.
      c.launch()?.recorder?.invalidate();
      const a = world.state.arcade;
      a[ARCADE_TEAM_BASE + ArcadeT.roundsWon] = won0;
      a[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.roundsWon] = won1;
    },
    setWeatherCharge: (team, value) => {
      c.launch()?.recorder?.invalidate();
      world.state.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.weatherCharge] = value;
    },
    setWeather: (kind, team) => {
      // As a cast would (systems/arcade/weather.ts): the slot, then its event to the views. Arcade only.
      c.launch()?.recorder?.invalidate();
      const a = world.state.arcade;
      const w = ARCADE_WORLD_BASE;
      const prev = a[w + ArcadeW.weather] ?? 0;
      a[w + ArcadeW.weather] = kind;
      a[w + ArcadeW.weatherUntil] = (a[w + ArcadeW.gameTick] ?? 0) + WEATHER_TICKS;
      a[w + ArcadeW.weatherTeam] = team;
      const tick = world.state.world[World.tick] ?? 0;
      c.rounds()?.([{ tick, sourceId: -1, kind: SimEventKind.weatherChanged, seq: 1000, weather: kind, prev, team }]);
    },
    grantStatus: (id, status, ticks) => {
      // Dev/test only: writes a timed status as applyTimedStatus would (STATUS_SLOTS 8 x STATUS_STRIDE 5: [id, source, start, expire, mag]).
      c.launch()?.recorder?.invalidate();
      const now = world.state.world[World.tick] ?? 0;
      for (let slot = 0; slot < 8; slot++) {
        const b = (id * 8 + slot) * 5;
        if ((world.state.status[b] ?? 0) !== 0) continue;
        world.state.status.set([status, id, now, now + ticks, 0], b);
        return;
      }
    },
  };
}
