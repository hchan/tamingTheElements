import {
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, characterId, CHARACTERS, Cmd, createMatch, createRenderView,
  ARCADE_TEAM_BASE, ArcadeT, DEFAULT_SIM_FLAGS, MAGIC_ORB, MAGIC_SPELLS, MagicSpell, ROUND_INTRO_TICKS, SIM_VERSION,
  SimEventKind, step, World, type SimEvent, type SimWorld,
} from '@core/index';
import type Phaser from 'phaser';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { arcadeAudioState, mountArcadeAudio } from './arcade-audio';
import { ELEMENTAL_READY_TICKS } from './arcade-cues';
import { fakeCtx } from './arcade-audio-testkit';
import { AudioManager } from './audio-manager';

// The chime against the sim's own ready tick: real casts, with the game clock held as hit-stop and super freezes hold it.
const heroOf = (element: string): string => CHARACTERS.find((c) => c.element === element)?.id ?? '';

/** A real match after the round intro; the player's team is `heroes`, the first one active, the foe next to it. */
function fight(heroes: readonly string[], withMagic: boolean): SimWorld {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: heroes.map((h) => ({ character: characterId(h), xp: 1 })), p2: [{ character: characterId('pax'), xp: 1 }],
  });
  for (let i = 0; i <= ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
  const view = createRenderView(world);
  const [mine, foe] = [view.arcade()?.active(0) ?? -1, view.arcade()?.active(1) ?? -1];
  world.state.x[foe] = (world.state.x[mine] ?? 0) + 100; // in Freeze's reach (water's elemental with magic on)
  world.state.y[foe] = world.state.y[mine] ?? 0;
  world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.magic] = 3 * MAGIC_ORB; // Freeze costs more than the round's start
  return world;
}

/** Mounts the layers on the world's render view and world tick, as the Arcade launch does (`app/arcade-setup.ts`). */
function mount(world: SimWorld) {
  const view = createRenderView(world);
  const { ctx } = fakeCtx();
  const audio = new AudioManager({ ctx, buffers: new Map() });
  void audio.unlock();
  const held = { audio, dispose: () => undefined };
  const events = { once() { return this; }, off() { return this; } };
  mountArcadeAudio({ events, audio: held } as unknown as Phaser.Scene & { audio: typeof held }, held,
    undefined, undefined, view, undefined, undefined, undefined, false, false, false, false, () => view.tick);
  /** Feeds one batch and returns how many cues it played. */
  const feed = (batch: readonly SimEvent[] = []): number => {
    const before = arcadeAudioState(audio).played;
    audio.consume(batch);
    return arcadeAudioState(audio).played - before;
  };
  return { view, feed };
}

const gameTick = (world: SimWorld): number => world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] ?? 0;

/** Casts the active hero's elemental (with `extra` commands on the same tick), feeds the batch, and reads the sim's lock. */
function cast(world: SimWorld, feed: (batch: readonly SimEvent[]) => number, extra = 0) {
  const at = gameTick(world);
  const batch = [...step(world, [Cmd.elemental | extra, 0])];
  const id = batch.find((e) => e.kind === SimEventKind.elementalCast)?.sourceId ?? -1;
  expect(id).toBeGreaterThanOrEqual(0);
  feed(batch);
  const readyAt = world.state.arcade[id * ARCADE_E + ArcadeE.elemReadyAt] ?? 0;
  return { id, readyAt, lock: readyAt - at, batch };
}

/** Holds the game clock for `ticks` world ticks, as a hit-stop or super freeze does, feeding the layers each tick. */
function freeze(world: SimWorld, ticks: number, feed: () => number): void {
  const held = gameTick(world);
  world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = (world.state.world[World.tick] ?? 0) + ticks;
  for (let i = 0; i < ticks; i++) {
    step(world, [0, 0]);
    expect(feed()).toBe(0);
  }
  expect(gameTick(world)).toBe(held); // the freeze held the clock
}

/** Runs the match, feeding empty batches, until the chime plays; returns the game tick it played on. */
function chimeTick(world: SimWorld, feed: () => number): number {
  for (let i = 0; i < 4000; i++) {
    step(world, [0, 0]);
    if (feed() > 0) return gameTick(world);
  }
  return -1;
}

const elements: readonly [string, number, MagicSpell][] = [
  ['fire', 1, MagicSpell.Ember],
  ['water', 2, MagicSpell.Freeze],
  ['earth', 3, MagicSpell.Stoneskin],
  ['air', 4, MagicSpell.Gale],
];

describe.each([['off', false], ['on', true]])('reload chime against the sim ready tick, magic %s', (_label, withMagic) => {
  beforeAll(() => { vi.stubGlobal('document', { hidden: false }); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it.each(elements)('%s: on the sim ready tick, with frozen ticks before the cast and inside the lock', (element, kind, spell) => {
    const world = fight([heroOf(element)], withMagic);
    const { feed } = mount(world);
    freeze(world, 30, feed);
    const { readyAt, lock } = cast(world, feed);
    expect(lock).toBe(withMagic ? MAGIC_SPELLS[spell].lockTicks : ELEMENTAL_READY_TICKS[kind]);
    freeze(world, 60, feed);
    expect(chimeTick(world, feed)).toBe(readyAt);
  });

  it('keeps the caster lock when a tag on the cast tick brings in another hero', () => {
    const world = fight([heroOf('fire'), heroOf('water')], withMagic);
    const { view, feed } = mount(world);
    const { id, readyAt, batch } = cast(world, feed, Cmd.swap1);
    expect(batch.some((e) => e.kind === SimEventKind.tagIn)).toBe(true);
    expect(view.arcade()?.active(0)).not.toBe(id);
    freeze(world, 60, feed);
    expect(chimeTick(world, feed)).toBe(readyAt);
  });

  it('stays silent for a cast that a rollback removed', () => {
    const world = fight([heroOf('fire')], withMagic);
    const { feed } = mount(world);
    const { id } = cast(world, feed);
    // What a resimulation without the cast leaves behind: the caster was never locked.
    world.state.arcade[id * ARCADE_E + ArcadeE.elemReadyAt] = 0;
    expect(chimeTick(world, feed)).toBe(-1);
  });
});
