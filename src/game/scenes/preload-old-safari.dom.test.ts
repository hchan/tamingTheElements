// @vitest-environment happy-dom
// Safari before 18.4 cannot play Ogg Vorbis, and every fight sound was Ogg only: each one is now offered as AAC too.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Loader = { Events: { COMPLETE: 'complete', PROGRESS: 'progress', FILE_KEY_COMPLETE: 'filecomplete-' } };
  return { default: { Scene, Loader }, Scene, Loader };
});
vi.mock('../boot/viewport', () => ({ LOGICAL_WIDTH: 1280, LOGICAL_HEIGHT: 720, fitScene: () => undefined }));
vi.mock('../hud/action-bar', () => ({ ACTION_SHEET: 'actions' }));
vi.mock('../hud/ability-icon-art', () => ({ AI_ICON_SLOTS: [], aiIconKey: (s: string) => s, aiIconUrl: (s: string) => s }));

import manifest from '../assets/manifest.generated.json';
import { Preload } from './Preload';

/** The URL lists Preload hands the loader for sounds. */
function soundRequests(): readonly (readonly string[])[] {
  // Test builds load sounds only on request.
  window.history.replaceState(null, '', '?ff=audio');
  const out: string[][] = [];
  const shape = { setStrokeStyle: () => shape, setOrigin: () => shape, width: 0 };
  const scene = Object.assign(new Preload(), {
    add: { rectangle: () => shape },
    load: {
      image: () => undefined,
      audio: (_key: string, urls: string[]) => { out.push(urls); },
      on: () => undefined,
      once: () => undefined,
    },
  });
  scene.preload();
  return out;
}

describe('fight sounds on a browser without Ogg', () => {
  it('offers each sound as Ogg first and then AAC', () => {
    const requests = soundRequests();
    expect(requests).toHaveLength(manifest.sounds.length);
    for (const urls of requests) {
      expect(urls[0]).toMatch(/\.ogg$/);
      expect(urls[1]).toBe(urls[0]?.replace(/ogg$/, 'm4a'));
    }
  });

  it('ships an AAC file beside every Ogg sound', () => {
    for (const s of manifest.sounds) {
      const path = resolve(import.meta.dirname, '../../../public/assets', s.url.replace(/ogg$/, 'm4a'));
      expect(existsSync(path), path).toBe(true);
      expect(readFileSync(path).subarray(4, 8).toString('latin1'), path).toBe('ftyp');
    }
  });
});
