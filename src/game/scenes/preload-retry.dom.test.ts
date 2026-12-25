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

import { Preload, PRELOAD_READY } from './Preload';

/**
 * As much of `LoaderPlugin` and `TextureManager` as Preload uses, behaving like Phaser's: a queued key that is already a texture
 * is skipped, a failed file adds no texture, and `complete` follows each run.
 */
function run(failures: Readonly<Record<string, number>>): { requests: string[]; runs: number; ready: unknown[][]; canvases: string[] } {
  const left = new Map(Object.entries(failures));
  const loaded = new Set<string>();
  const queue: string[] = [];
  const onComplete: Array<() => void> = [];
  const out = { requests: [] as string[], runs: 0, ready: [] as unknown[][], canvases: [] as string[] };
  const start = (): void => {
    out.runs += 1;
    for (const key of queue.splice(0)) {
      out.requests.push(key);
      const n = left.get(key) ?? 0;
      if (n > 0) left.set(key, n - 1);
      else loaded.add(key);
    }
    for (const fn of onComplete.splice(0)) fn();
  };
  const shape = { setStrokeStyle: () => shape, setOrigin: () => shape, width: 0 };
  const context = { beginPath: vi.fn(), ellipse: vi.fn(), fill: vi.fn(), stroke: vi.fn() };
  const scene = Object.assign(new Preload(), {
    add: { rectangle: () => shape },
    load: {
      image: (key: string) => {
        if (!loaded.has(key) && !queue.includes(key)) queue.push(key);
      },
      audio: () => undefined,
      on: () => undefined,
      once: (event: string, fn: () => void) => {
        if (event === 'complete') onComplete.push(fn);
      },
      start,
    },
    textures: {
      exists: (key: string) => loaded.has(key),
      createCanvas: (key: string) => {
        out.canvases.push(key);
        loaded.add(key);
        return { context, refresh: () => undefined };
      },
    },
    game: { events: { emit: (event: string, ...args: unknown[]) => { out.ready.push([event, ...args]); } } },
  });
  scene.preload();
  start();
  scene.create();
  return out;
}

const times = (requests: readonly string[], key: string): number => requests.filter((k) => k === key).length;

describe('Preload with a picture that fails', () => {
  it('goes on at once when every picture arrives', () => {
    const r = run({});
    expect(r.runs).toBe(1);
    expect(r.ready).toEqual([[PRELOAD_READY, []]]);
  });

  it('asks once more, and says nothing is missing when that works', () => {
    const r = run({ 'map:fiara': 1 });
    expect(times(r.requests, 'map:fiara')).toBe(2);
    expect(times(r.requests, 'map:treenoc')).toBe(1);
    expect(r.ready).toEqual([[PRELOAD_READY, []]]);
    expect(r.canvases).toEqual([]);
  });

  it('gives up after the second try, names what is missing and stands in for what would be a green box', () => {
    const r = run({ 'map:fiara': 9, 'bg:fire': 9 });
    expect(times(r.requests, 'map:fiara')).toBe(2);
    expect(r.ready).toEqual([[PRELOAD_READY, ['map:fiara', 'bg:fire']]]);
    expect(r.canvases).toEqual(['map:fiara']);
  });

  it('does not count the loading screen’s own picture', () => {
    const r = run({ loadart: 9 });
    expect(r.ready).toEqual([[PRELOAD_READY, []]]);
  });
});
