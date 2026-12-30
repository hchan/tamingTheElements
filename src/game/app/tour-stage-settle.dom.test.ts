// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';
import type { ArcadeResult } from './arcade-setup';
import { serializeRun, startRun } from './tour-model';
import { TOUR_KEY } from './tour-store';
import { tourScreen } from './tour';

/** The stage card follows a win by itself, with Space and Enter the attack keys: a press already on its way must not start the fight. */
const m = vi.hoisted(() => ({ results: [] as Array<(r: ArcadeResult) => void> }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: () => Promise.resolve({ arcadeSetup: { arcadeLaunch: vi.fn() }, phaserConfig: {
    createGame: () => ({ destroy: () => undefined, events: { once: (_e: string, fn: () => void) => { fn(); } } }),
  } }),
}));
vi.mock('./tour-arena', () => ({
  launchArena: (o: { onResult: (r: ArcadeResult) => void }) => { m.results.push(o.onResult); return {}; },
}));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));

const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');

let now = 0;
const rigs: (() => void)[] = [];
beforeEach(() => {
  now = 10_000;
  m.results.length = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  for (const off of rigs.splice(0)) off();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** A key press on the focused button, clicking it as a browser does unless the press was refused. */
function press(key: string, afterMs: number): void {
  now += afterMs;
  const on = document.activeElement as HTMLElement;
  if (on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))) on.click();
}

describe('the stage card after a won World Tour fight', () => {
  it.each(['Enter', ' '])('stays through a mashed %j, then takes a rested one', async (key) => {
    const host = document.createElement('div');
    document.body.append(host);
    const data = new Map<string, string>([[TOUR_KEY, serializeRun(startRun([A, B, C], 5))]]);
    const screen = tourScreen({
      flags: { ...DEFAULT_UI_FLAGS, holdSplash: true }, navigate: () => undefined, randomSeed: () => 7,
      storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
    });
    screen.mount(host);
    rigs.push(() => { screen.unmount(); });
    document.getElementById('tourResumeRun')?.click();
    document.getElementById('tourFight')?.click();
    document.getElementById('tourSplash')?.click();
    await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
    m.results[0]?.({ outcome: 'win', pick: {} } as unknown as ArcadeResult);
    expect(document.activeElement?.id).toBe('tourFight');
    press(key, 120);
    press(key, 400);
    expect(document.getElementById('tourStage')).not.toBeNull();
    press(key, 600);
    expect(document.getElementById('tourStage')).toBeNull();
  });

  it.each(['Enter', ' '])('reached by the defeat card\'s Continue, stays through a quick second %j', async (key) => {
    const host = document.createElement('div');
    document.body.append(host);
    const data = new Map<string, string>([[TOUR_KEY, serializeRun(startRun([A, B, C], 5))]]);
    const screen = tourScreen({
      flags: { ...DEFAULT_UI_FLAGS, holdSplash: true }, navigate: () => undefined, randomSeed: () => 7,
      storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
    });
    screen.mount(host);
    rigs.push(() => { screen.unmount(); });
    document.getElementById('tourResumeRun')?.click();
    document.getElementById('tourFight')?.click();
    document.getElementById('tourSplash')?.click();
    await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
    m.results[0]?.({ outcome: 'lose', pick: {} } as unknown as ArcadeResult);
    expect(document.activeElement?.id).toBe('tourContinue');
    press(key, 600);
    expect(document.activeElement?.id).toBe('tourFight');
    press(key, 120);
    press(key, 400);
    expect(document.getElementById('tourStage')).not.toBeNull();
    press(key, 600);
    expect(document.getElementById('tourStage')).toBeNull();
  });
});
