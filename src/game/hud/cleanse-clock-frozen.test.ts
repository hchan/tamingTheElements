import {
  ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, characterId, Cmd, createMatch, createRenderView,
  DEFAULT_SIM_FLAGS, MAGIC_ORB, ROUND_INTRO_TICKS, SIM_VERSION, SimEventKind, step, World, type RenderView, type SimWorld,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { cleanseClockOf } from './cleanse-clock';

/** A real 1v1 match, stepped through the round intro. */
function fight(withMagic: boolean): { world: SimWorld; view: RenderView } {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('pax'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  for (let i = 0; i <= ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
  return { world, view: createRenderView(world) };
}

/** Holds the game clock for `ticks` world ticks, as a hit-stop or super freeze does, and runs them. */
function freeze(world: SimWorld, ticks: number): void {
  const gameTick = world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick];
  world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = (world.state.world[World.tick] ?? 0) + ticks;
  for (let i = 0; i < ticks; i++) step(world, [0, 0]);
  expect(world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick]).toBe(gameTick); // the freeze held the clock
}

/** Casts Cleanse, feeding the clock as `feedCleanse` does, and returns the caster and the sim's own ready tick. */
function cast(world: SimWorld, view: RenderView): { id: number; readyAt: number } {
  const events = step(world, [Cmd.cleanse, 0]);
  const id = events.find((e) => e.kind === SimEventKind.cleanse)?.sourceId ?? -1;
  expect(id).toBeGreaterThanOrEqual(0);
  cleanseClockOf(view).consume(events, view.tick);
  return { id, readyAt: world.state.arcade[id * ARCADE_E + ArcadeE.cleanseReadyAt] ?? 0 };
}

const gameTickOf = (view: RenderView): number => view.actionBar(0)?.tick ?? 0;

describe.each([['off', false], ['on', true]])('Cleanse box against the sim ready tick, magic %s', (_label, withMagic) => {
  it('counts exactly to the sim ready tick after a freeze before the cast', () => {
    const { world, view } = fight(withMagic);
    freeze(world, 60);
    const { id, readyAt } = cast(world, view);
    expect(cleanseClockOf(view).leftIn(id, gameTickOf(view))).toBe(readyAt - gameTickOf(view));
  });

  it('stands still through a freeze inside the lock, and is ready when the sim accepts the next cast', () => {
    const { world, view } = fight(withMagic);
    const clock = cleanseClockOf(view);
    const { id, readyAt } = cast(world, view);
    freeze(world, 60);
    expect(clock.leftIn(id, gameTickOf(view))).toBe(readyAt - gameTickOf(view));
    while (gameTickOf(view) < readyAt - 1) step(world, [0, 0]);
    expect(clock.leftIn(id, gameTickOf(view))).toBe(1);
    step(world, [0, 0]);
    expect(clock.leftIn(id, gameTickOf(view))).toBe(0);
    world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.magic] = 3 * MAGIC_ORB; // pay for the second spell with magic on
    expect(step(world, [Cmd.cleanse, 0]).some((e) => e.kind === SimEventKind.cleanse)).toBe(true);
  });
});
