import { describe, expect, it, vi } from 'vitest';
import {
  ARCADE_T,
  ARCADE_TEAM_BASE,
  ARCADE_WORLD_BASE,
  ArcadeT,
  ArcadeW,
  EntityFlag,
  EntityKind,
  SimEventKind,
  WEATHER_TICKS,
  World,
  createWorld,
  type RenderView,
  type SimEvent,
} from '@core/index';
import type { FixedStepDriver } from '../loop/fixed-step-driver';
import { createArenaProbe, type ArenaProbeContext } from './arena-probe';

vi.mock('./Hud', () => ({ HUD_SCENE: 'Hud' }));
vi.mock('phaser', () => ({ default: {} }));

// Pure parts of the __TTE__.arena probe only: the Phaser-backed getters (camera, fx, overlays, ...) are e2e territory.
function setup() {
  const world = createWorld(1, undefined, true);
  const invalidate = vi.fn();
  const advance = vi.fn();
  const pause = vi.fn();
  const rounds = vi.fn<(e: readonly SimEvent[]) => void>();
  const c = {
    world,
    scene: {},
    view: { tick: 7 } as unknown as RenderView,
    driver: { isPaused: true, pause } as unknown as FixedStepDriver,
    launch: () => ({ recorder: { invalidate } }),
    rounds: () => rounds,
    advance,
    clicks: () => [3, 4],
  } as unknown as ArenaProbeContext;
  return { c, invalidate, advance, pause, rounds };
}

function spawn(c: ArenaProbeContext, id: number, flags: number): void {
  const s = c.world.state;
  s.kind[id] = EntityKind.character;
  s.flags[id] = flags;
  s.team[id] = id % 2;
  s.x[id] = 10 + id;
  s.y[id] = 20 + id;
  s.w[id] = 30;
  s.h[id] = 40;
  s.hp[id] = 50;
  s.maxHp[id] = 60;
}

describe('arena probe (pure parts)', () => {
  it('reads tick and paused from the view and driver, and copies clicks', () => {
    const { c } = setup();
    const p = createArenaProbe(c);
    expect(p.tick).toBe(7);
    expect(p.paused).toBe(true);
    const a = p.clicks();
    expect(a).toEqual([3, 4]);
    expect(a).not.toBe(c.clicks());
  });

  it('characters lists only alive, non-benched characters', () => {
    const { c } = setup();
    spawn(c, 0, EntityFlag.alive);
    spawn(c, 1, EntityFlag.alive | EntityFlag.benched);
    spawn(c, 2, 0);
    spawn(c, 3, EntityFlag.alive);
    c.world.state.kind[3] = EntityKind.projectile;
    expect(createArenaProbe(c).characters()).toEqual([{ id: 0, team: 0, x: 10, y: 20, w: 30, h: 40, hp: 50, maxHp: 60 }]);
  });

  it('setHp and place write the state and invalidate the recorder', () => {
    const { c, invalidate } = setup();
    const p = createArenaProbe(c);
    p.setHp(2, 9);
    expect(c.world.state.hp[2]).toBe(9);
    expect(invalidate).toHaveBeenCalledTimes(1);
    p.place(2, 100, 200, 3);
    const s = c.world.state;
    expect([s.x[2], s.px[2], s.y[2], s.py[2], s.dir[2]]).toEqual([100, 100, 200, 200, 3]);
    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it('arcade setters hit the right team slot', () => {
    const { c, invalidate } = setup();
    const p = createArenaProbe(c);
    const a = c.world.state.arcade;
    p.setMeter(1, 77);
    expect(a[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.meter]).toBe(77);
    expect(a[ARCADE_TEAM_BASE + ArcadeT.meter]).toBe(0);
    p.setWeatherCharge(0, 55);
    expect(a[ARCADE_TEAM_BASE + ArcadeT.weatherCharge]).toBe(55);
    expect(a[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.weatherCharge]).toBe(0);
    p.setRoundsWon(2, 1);
    expect(a[ARCADE_TEAM_BASE + ArcadeT.roundsWon]).toBe(2);
    expect(a[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.roundsWon]).toBe(1);
    expect(invalidate).toHaveBeenCalledTimes(3);
  });

  it('setWeather writes the slot and emits weatherChanged with the previous kind', () => {
    const { c, rounds } = setup();
    const p = createArenaProbe(c);
    const a = c.world.state.arcade;
    a[ARCADE_WORLD_BASE + ArcadeW.gameTick] = 40;
    c.world.state.world[World.tick] = 5;
    p.setWeather(2, 1);
    p.setWeather(3, 0);
    expect(a[ARCADE_WORLD_BASE + ArcadeW.weather]).toBe(3);
    expect(a[ARCADE_WORLD_BASE + ArcadeW.weatherUntil]).toBe(40 + WEATHER_TICKS);
    expect(a[ARCADE_WORLD_BASE + ArcadeW.weatherTeam]).toBe(0);
    expect(rounds).toHaveBeenCalledTimes(2);
    expect(rounds.mock.calls[1]?.[0]).toEqual([{ tick: 5, sourceId: -1, kind: SimEventKind.weatherChanged, seq: 1000, weather: 3, prev: 2, team: 0 }]);
  });

  it('grantStatus fills the first free slot of the entity and skips used ones', () => {
    const { c } = setup();
    const p = createArenaProbe(c);
    c.world.state.world[World.tick] = 10;
    p.grantStatus(1, 4, 25);
    p.grantStatus(1, 5, 30);
    const st = c.world.state.status;
    expect([...st.slice(8 * 5, 8 * 5 + 5)]).toEqual([4, 1, 10, 35, 0]);
    expect([...st.slice(9 * 5, 9 * 5 + 5)]).toEqual([5, 1, 10, 40, 0]);
    expect(st[10 * 5]).toBe(0);
  });

  it('step pauses the driver and advances n times with the given commands', () => {
    const { c, advance, pause } = setup();
    const p = createArenaProbe(c);
    p.step(3, [1, 2]);
    expect(pause).toHaveBeenCalledTimes(1);
    expect(advance).toHaveBeenCalledTimes(3);
    expect(advance).toHaveBeenLastCalledWith([1, 2]);
    p.step(1);
    expect(advance).toHaveBeenLastCalledWith([0, 0]);
    p.stepLive(2);
    expect(advance).toHaveBeenLastCalledWith([undefined, undefined]);
    expect(advance).toHaveBeenCalledTimes(6);
  });
});
