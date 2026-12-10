import { describe, expect, it } from 'vitest';
import { DEFAULT_PICK } from './arcade-pick';
import { TrainingDummy } from './training-dummy';
import { applyTickCheats, ARCADE_TEAM_BASE, ArcadeT, createMatch, METER_MAX } from '@core/index';
import { DEFAULT_DUMMY_MODE, trainingLaunch, trainingSession } from './training-setup';
import type { TickCheats } from '@core/menu-index';
import type { ArenaLaunch } from '../scenes/launch';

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
