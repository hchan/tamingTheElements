// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Loader = { Events: { COMPLETE: 'complete', PROGRESS: 'progress', FILE_KEY_COMPLETE: 'filecomplete-' } };
  return { default: { Scene, Loader }, Scene, Loader };
});
vi.mock('../boot/viewport', () => ({ LOGICAL_WIDTH: 1280, LOGICAL_HEIGHT: 720, fitScene: () => undefined }));
vi.mock('../hud/action-bar', () => ({ ACTION_SHEET: 'actions' }));
vi.mock('../hud/ability-icon-art', () => ({ AI_ICON_SLOTS: [], aiIconKey: (s: string) => s, aiIconUrl: (s: string) => s }));

import { Preload } from '../scenes/Preload';

/** As much of Phaser's loader and its files as the time limit touches: a request stays in flight until `onError` gives up. */
function fakeLoader() {
  const inflight = new Set<unknown>();
  const heard = new Map<string, (() => void)[]>();
  const hung = (type = 'image') => {
    let retries = 2;
    const file = {
      type,
      state: 11, // Phaser.Loader.FILE_LOADING
      tries: 1,
      aborted: 0,
      xhrLoader: { abort: () => { file.aborted += 1; } },
      resetXHR: () => undefined,
      onError: () => {
        if (retries > 0) { retries -= 1; file.tries += 1; } else { inflight.delete(file); }
      },
    };
    inflight.add(file);
    return file;
  };
  const load = {
    inflight,
    list: new Set<unknown>(),
    image: () => undefined,
    audio: () => undefined,
    on: (event: string, fn: () => void) => { heard.set(event, [...(heard.get(event) ?? []), fn]); },
    once: () => undefined,
  };
  return { load, hung, emit: (event: string) => { for (const fn of heard.get(event) ?? []) fn(); } };
}

function preload() {
  const loader = fakeLoader();
  const shape = { setStrokeStyle: () => shape, setOrigin: () => shape, width: 0 };
  Object.assign(new Preload(), { add: { rectangle: () => shape }, load: loader.load }).preload();
  return loader;
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('a picture that never answers', () => {
  it('ends each of its tries after 15 s of silence, so the loading bar finishes', () => {
    const l = preload();
    const file = l.hung();
    vi.advanceTimersByTime(14_999);
    expect(file.aborted).toBe(0);
    vi.advanceTimersByTime(1);
    expect([file.aborted, file.tries]).toEqual([1, 2]);
    vi.advanceTimersByTime(30_000);
    expect(file.aborted).toBe(3);
    expect(l.load.inflight.size).toBe(0);
    vi.advanceTimersByTime(15_000);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops watching quietly once the game is destroyed, when Phaser nulls the loader queues', () => {
    const l = preload();
    l.hung();
    Object.assign(l.load, { inflight: null, list: null });
    expect(() => vi.advanceTimersByTime(15_000)).not.toThrow();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('is not cut off while bytes are still arriving, however long the whole download takes', () => {
    const l = preload();
    const file = l.hung();
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(10_000);
      l.emit('fileprogress');
    }
    expect(file.aborted).toBe(0);
  });

  it('leaves sounds to their own limit, and a picture already downloaded to be decoded', () => {
    const l = preload();
    const sound = l.hung('audio');
    const decoding = l.hung();
    decoding.state = 13;
    vi.advanceTimersByTime(60_000);
    expect([sound.aborted, decoding.aborted]).toEqual([0, 0]);
  });
});

describe('every picture request in the game', () => {
  it('goes through loadPicture, which has the time limit', () => {
    const sources = import.meta.glob<string>(['../**/*.ts', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true });
    const direct = Object.entries(sources).filter(([path, text]) => !path.endsWith('load-picture.ts') && /\bload\.(image|spritesheet|atlas)\(/.test(text));
    expect(direct.map(([path]) => path)).toEqual([]);
  });
});
