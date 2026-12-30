// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  // The values of `Phaser.Loader.Events`.
  const Loader = { Events: { COMPLETE: 'complete', PROGRESS: 'progress', FILE_KEY_COMPLETE: 'filecomplete-' } };
  return { default: { Scene, Loader }, Scene, Loader };
});
vi.mock('../boot/viewport', () => ({ LOGICAL_WIDTH: 1280, LOGICAL_HEIGHT: 720, fitScene: () => undefined }));
// The HUD modules draw with Phaser; Preload only takes their keys.
vi.mock('../hud/action-bar', () => ({ ACTION_SHEET: 'actions' }));
vi.mock('../hud/ability-icon-art', () => ({ AI_ICON_SLOTS: [], aiIconKey: (s: string) => s, aiIconUrl: (s: string) => s }));

import { Preload } from './Preload';

describe('Preload with a sound that never answers', () => {
  it('gives every sound request a time limit, so the fight still opens', () => {
    window.history.replaceState(null, '', '/?ff=audio');
    const limits: number[] = [];
    const shape = { setStrokeStyle: () => shape, setOrigin: () => shape, width: 0 };
    const scene = Object.assign(new Preload(), {
      add: { rectangle: () => shape },
      load: {
        image: () => undefined,
        audio: (_key: string, _urls: string[], _config?: unknown, xhr?: { timeout?: number }) => { limits.push(xhr?.timeout ?? 0); },
        on: () => undefined,
        once: () => undefined,
      },
    });
    scene.preload();
    expect(limits.length).toBeGreaterThan(0);
    // 0 is "wait for ever". Phaser tries a timed-out file three times in all; the whole wait stays under a minute.
    expect(limits.every((ms) => ms > 0 && ms * 3 <= 60_000)).toBe(true);
  });
});
