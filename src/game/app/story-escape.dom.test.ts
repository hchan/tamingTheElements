// @vitest-environment happy-dom
// Escape in the story is the story's Skip: the menu keys must not leave the page as well (story-escape-replays-story-1229).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { navigateHash, replaceHash } from '@ui/dom';
import { startRouter } from '@ui/router';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage } from '../platform/storage/save-store';
import type { ReplayStore } from '../platform/storage/replay-store';
import { Cinematic, type CinematicLaunch } from '../scenes/Cinematic';
import { AppFlow } from './flow';
import { flush } from './flow-kit';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Scenes = { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } };
  const Input = { Events: { POINTER_DOWN: 'pointerdown' } };
  return { default: { Scene, Scenes, Input }, Scene, Scenes, Input };
});
vi.mock('../boot/viewport', () => ({ LOGICAL_WIDTH: 1280, LOGICAL_HEIGHT: 720, crisp: (_s: unknown, style: unknown) => style, fitScene: () => undefined, phoneBoost: () => 1 }));
vi.mock('../scenes/scene-wipe', () => ({ playSceneWipe: () => undefined }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
/** The real story scene (and its real key listener) on a stand-in Phaser. */
vi.mock('../boot/phaser-config', () => ({
  createGame: (_host: HTMLElement, _demo: boolean, launch: CinematicLaunch) => {
    const handlers = new Map<string, () => void>();
    const text = (): unknown => {
      const t: Record<string, unknown> = {};
      for (const k of ['setOrigin', 'setDepth', 'setInteractive', 'setText', 'setVisible', 'on']) t[k] = () => t;
      return t;
    };
    const scene = Object.assign(new Cinematic(), {
      input: { on: () => undefined, off: () => undefined },
      add: { text },
      cameras: { main: {} },
      scale: { displaySize: { width: 1280 } },
      events: { once: (e: string, fn: () => void) => { handlers.set(e, fn); }, off: () => undefined },
      tweens: { killAll: () => undefined, add: () => undefined },
      textures: { exists: () => false },
      scene: { stop: () => undefined },
    });
    scene.init(launch);
    scene.create();
    return { destroy: () => { handlers.get('destroy')?.(); }, events: { once: (_e: string, fn: () => void) => { queueMicrotask(fn); } } };
  },
}));

let host: HTMLElement;
let stop: () => void = () => undefined;

beforeEach(async () => {
  window.location.hash = '';
  host = document.createElement('main');
  document.body.append(host);
  const flow = new AppFlow({
    store: createLocalSaveStore(createMemoryStorage(), () => 1),
    flags: DEFAULT_UI_FLAGS,
    now: () => 1,
    navigate: navigateHash,
    replace: replaceHash,
    replays: {} as ReplayStore,
  });
  const blank = () => ({ mount: () => undefined, unmount: () => undefined });
  stop = startRouter(host, { ...flow.screens(), main: blank });
  navigateHash('about');
  await flush();
});

afterEach(() => {
  stop();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

async function go(route: string): Promise<void> {
  navigateHash(route);
  await flush();
}

const escape = (): void => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
};

it('Escape on the story opened from Help returns to Help once and does not go back into the story', async () => {
  await go('main');
  await go('help');
  await go('storyMode');
  expect(document.querySelector('#game')).not.toBeNull();
  const back = vi.spyOn(window.history, 'back');
  const length = window.history.length;
  escape();
  await flush();
  expect(window.location.hash).toBe('#help');
  // One step back to the Help entry it came from: no new entry pushed first.
  expect(back).toHaveBeenCalledTimes(1);
  expect(window.history.length).toBe(length);
});

it('Escape on the story opened from the menu leaves no story entry behind the main menu', async () => {
  await go('main');
  await go('storyMode');
  const length = window.history.length;
  escape();
  await flush();
  expect(window.location.hash).toBe('#main');
  expect(window.history.length).toBe(length);
});
