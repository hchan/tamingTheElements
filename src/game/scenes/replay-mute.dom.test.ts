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

import { Arena } from './Arena';
import { fakePhaser } from './fake-arena-phaser-testkit';
import { readMuted } from '../audio/arena-audio';
import { safeLocalStorage } from '../platform/storage/local-save-store';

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
  rec.record(world, [0, 0]);
  step(world, [0, 0]);
  return rec.finish(world);
}

const press = (over: KeyboardEventInit = {}): void => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM', key: 'm', ctrlKey: true, ...over }));
};

it('Ctrl-M mutes and unmutes a replay, as in a fight, and stops listening when it closes', async () => {
  const replay = shortReplay();
  const fake = fakePhaser();
  const arena = new Arena();
  Object.assign(arena, fake.world);
  arena.init({ setup: setupFromHeader(replay.header), playback: { replay, onStatus: () => undefined, attach: () => undefined } });
  arena.create();
  await vi.dynamicImportSettled();
  const muted = (): boolean | undefined => arena.audio?.audio.muted;
  expect(muted()).toBe(false);
  press();
  expect(muted()).toBe(true);
  expect(readMuted(safeLocalStorage()), 'the choice is saved').toBe(true);
  press({ repeat: true });
  press({ ctrlKey: false });
  press({ metaKey: true });
  press({ altKey: true });
  expect(muted(), 'a held key, a bare M and a system shortcut change nothing').toBe(true);
  press();
  expect(muted()).toBe(false);
  fake.events.emit('shutdown');
  press();
  expect(readMuted(safeLocalStorage()), 'no listener is left behind').toBe(false);
}, 240_000);
