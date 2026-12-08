import { describe, expect, it, vi } from 'vitest';
import {
  ARCADE_T,
  ARCADE_TEAM_BASE,
  ARCADE_WORLD_BASE,
  ArcadeT,
  ArcadeW,
  SimEventKind,
  WEATHER_TICKS,
  World,
  createWorld,
  type SimEvent,
} from '@core/index';
import { setterProbe, type SetterProbeContext } from './arena-probe-setters';

function setup() {
  const world = createWorld(1, undefined, true);
  const invalidate = vi.fn();
  const rounds = vi.fn<(e: readonly SimEvent[]) => void>();
  const c: SetterProbeContext = { world, launch: () => ({ recorder: { invalidate } }) as never, rounds: () => rounds };
  return { world, invalidate, rounds, p: setterProbe(c) };
}

describe('arena probe setters', () => {
  it('setMeter and setWeatherCharge write the per-team arcade slot and invalidate the recorder', () => {
    const { world, invalidate, p } = setup();
    p.setMeter(1, 42);
    p.setWeatherCharge(0, 9);
    expect(world.state.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.meter]).toBe(42);
    expect(world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.weatherCharge]).toBe(9);
    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it('setRoundsWon writes both teams', () => {
    const { world, p } = setup();
    p.setRoundsWon(2, 1);
    expect(world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.roundsWon]).toBe(2);
    expect(world.state.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.roundsWon]).toBe(1);
  });

  it('setWeather writes the slot and emits a weatherChanged event', () => {
    const { world, rounds, p } = setup();
    p.setWeather(3, 1);
    const a = world.state.arcade;
    expect(a[ARCADE_WORLD_BASE + ArcadeW.weather]).toBe(3);
    expect(a[ARCADE_WORLD_BASE + ArcadeW.weatherTeam]).toBe(1);
    expect(a[ARCADE_WORLD_BASE + ArcadeW.weatherUntil]).toBe((a[ARCADE_WORLD_BASE + ArcadeW.gameTick] ?? 0) + WEATHER_TICKS);
    const ev = rounds.mock.calls[0]?.[0][0];
    expect(ev).toMatchObject({ kind: SimEventKind.weatherChanged, weather: 3, team: 1, tick: world.state.world[World.tick] ?? 0 });
  });

  it('grantStatus fills the first free slot only', () => {
    const { world, p } = setup();
    p.grantStatus(2, 5, 100);
    p.grantStatus(2, 6, 100);
    const st = world.state.status;
    expect([st[80], st[81], st[83]]).toEqual([5, 2, 100]);
    expect(st[85]).toBe(6);
  });
});
