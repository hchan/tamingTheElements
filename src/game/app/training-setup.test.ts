import { describe, expect, it } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_PICK } from './arcade-pick';
import { TrainingDummy } from './training-dummy';
import { applyTickCheats, ARCADE_TEAM_BASE, ArcadeT, createMatch, METER_MAX } from '@core/index';
import { DEFAULT_DUMMY_MODE, trainingLaunch, trainingSession } from './training-setup';
import type { TickCheats } from '@core/menu-index';

const tick = (l: ArenaLaunch | undefined): TickCheats => (l?.tickCheats as () => TickCheats)();

describe('trainingLaunch', () => {
  it('puts a standing TrainingDummy on side 1 and records nothing', () => {
    let given: TrainingDummy | undefined;
    const l = trainingLaunch(DEFAULT_PICK, 7, { onResult: () => undefined, onDummy: (d) => { given = d; } });
    expect(l.enemy).toBeInstanceOf(TrainingDummy);
    expect(l.enemy).toBe(given);
    expect(given?.getMode()).toBe(DEFAULT_DUMMY_MODE);
    expect(DEFAULT_DUMMY_MODE).toBe('stand');
    expect(l.recorder).toBeUndefined();
  });

  it('honours an explicit mode', () => {
    const l = trainingLaunch(DEFAULT_PICK, 7, { onResult: () => undefined, mode: 'guard' });
    expect((l.enemy as TrainingDummy).getMode()).toBe('guard');
  });

  it('Infinite meter: the live launch refills team 0 hyper meter every tick, and a restart keeps the choice', () => {
    const launches: ArenaLaunch[] = [];
    const session = trainingSession((l) => { launches.push(l); }, 7);
    session.start();
    session.setInfiniteMeter(true);
    const world = createMatch(launches[0]?.setup as ArenaLaunch['setup']);
    const slot = ARCADE_TEAM_BASE + ArcadeT.meter;
    world.state.arcade[slot] = 0;
    applyTickCheats(world, tick(launches[0]));
    expect(world.state.arcade[slot]).toBe(METER_MAX);
    session.setInfiniteMeter(false);
    world.state.arcade[slot] = 0;
    applyTickCheats(world, tick(launches[0]));
    expect(world.state.arcade[slot]).toBe(0);
    session.setInfiniteMeter(true);
    session.reset();
    world.state.arcade[slot] = 0;
    applyTickCheats(world, tick(launches[1]));
    expect(world.state.arcade[slot]).toBe(METER_MAX);
  });
});

describe('forced hit-stun drill option', () => {
  it('is off by default; a drill sets the sim flag, restarts once, and keeps it on later restarts', () => {
    const launches: ArenaLaunch[] = [];
    const session = trainingSession((l) => { launches.push(l); }, 7);
    session.start();
    expect(launches[0]?.setup.flags.xTrainingHitStun).toBe(false);
    session.setForceHitStun(false);
    expect(launches).toHaveLength(1);
    session.setForceHitStun(true);
    expect(launches).toHaveLength(2);
    expect(launches[1]?.setup.flags.xTrainingHitStun).toBe(true);
    session.reset();
    expect(launches[2]?.setup.flags.xTrainingHitStun).toBe(true);
    session.setForceHitStun(false);
    expect(launches[3]?.setup.flags.xTrainingHitStun).toBe(false);
  });
});

describe('trainingSession', () => {
  const setup = (): { launches: ArenaLaunch[]; session: ReturnType<typeof trainingSession> } => {
    const launches: ArenaLaunch[] = [];
    return { launches, session: trainingSession((l) => launches.push(l), 7) };
  };
  const dummyOf = (l: ArenaLaunch | undefined): TrainingDummy => l?.enemy as TrainingDummy;

  it('start launches once with a default-mode TrainingDummy', () => {
    const { launches, session } = setup();
    expect(launches).toHaveLength(0);
    session.start();
    expect(launches).toHaveLength(1);
    expect(dummyOf(launches[0])).toBeInstanceOf(TrainingDummy);
    expect(dummyOf(launches[0]).getMode()).toBe(DEFAULT_DUMMY_MODE);
  });

  it('setMode before start applies to the first launch', () => {
    const { launches, session } = setup();
    session.setMode('guard');
    expect(launches).toHaveLength(0);
    session.start();
    expect(launches).toHaveLength(1);
    expect(dummyOf(launches[0]).getMode()).toBe('guard');
  });

  it('setMode after start updates the live dummy and keeps it for restarts without relaunching', () => {
    const { launches, session } = setup();
    session.start();
    const first = dummyOf(launches[0]);
    session.setMode('guard');
    expect(launches).toHaveLength(1);
    expect(first.getMode()).toBe('guard');
    session.reset();
    expect(launches).toHaveLength(2);
    expect(dummyOf(launches[1]).getMode()).toBe('guard');
  });

  it('setGhost relaunches straight away', () => {
    const { launches, session } = setup();
    session.start();
    session.setGhost(undefined);
    expect(launches).toHaveLength(2);
    expect(dummyOf(launches[1])).toBeInstanceOf(TrainingDummy);
    expect(dummyOf(launches[1])).not.toBe(dummyOf(launches[0]));
  });

  it('reset relaunches with a fresh dummy', () => {
    const { launches, session } = setup();
    session.start();
    session.reset();
    expect(launches).toHaveLength(2);
    expect(dummyOf(launches[1])).not.toBe(dummyOf(launches[0]));
  });
});
