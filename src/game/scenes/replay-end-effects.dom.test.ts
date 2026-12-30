// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { DEFAULT_SIM_FLAGS, ReplayRecorder, SIM_VERSION, characterId, createMatch, setupFromHeader, step, type MatchSetup } from '@core/index';
import { expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  function Vector2(this: { x: number; y: number }, x = 0, y = 0): void { this.x = x; this.y = y; }
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: { Vector2 }, Events: {}, Scenes: { Events }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

/** Whether the Arena's event effects (hit flash, K.O. wash, damage numbers) are holding their frame. */
const fx = vi.hoisted(() => ({ held: (): boolean => false }));
vi.mock('./arena-fx', async (original) => {
  const real = await original<typeof import('./arena-fx')>();
  return { createArenaFx: (d: Parameters<typeof real.createArenaFx>[0]) => { fx.held = d.held; return real.createArenaFx(d); } };
});

import { Arena } from './Arena';
import { fakePhaser } from './fake-arena-phaser-testkit';
import type { PlaybackControls } from './launch';

const TICKS = 10;

function shortReplay() {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION,
    seed: 3,
    flags: DEFAULT_SIM_FLAGS,
    chapter: 1,
    difficulty: 1,
    p1: [{ character: characterId('lavax'), xp: 20 }],
    p2: [{ character: characterId('pax'), xp: 20 }],
  };
  const world = createMatch(setup);
  const rec = new ReplayRecorder(setup);
  for (let t = 0; t < TICKS; t++) {
    rec.record(world, [0, 0]);
    step(world, [0, 0]);
  }
  return rec.finish(world);
}

it('the effects of a replay that has ended fade, while a paused one holds them', async () => {
  const replay = shortReplay();
  let controls: PlaybackControls | undefined;
  const fake = fakePhaser();
  const arena = new Arena();
  Object.assign(arena, fake.world);
  arena.init({ setup: setupFromHeader(replay.header), playback: { replay, onStatus: () => undefined, attach: (c) => { controls = c; } } });
  arena.create();
  await vi.dynamicImportSettled();
  controls?.setPaused(true);
  expect(fx.held()).toBe(true);
  for (let t = 0; t < TICKS - 1; t++) controls?.step();
  arena.update(); // the one frame a step lets the effects age in has been drawn
  expect(fx.held()).toBe(true);
  controls?.step();
  arena.update();
  expect(fx.held()).toBe(false);
  fake.events.emit('shutdown');
}, 240_000);
