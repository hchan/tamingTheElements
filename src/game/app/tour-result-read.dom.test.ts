// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';
import type { ArcadeResult } from './arcade-setup';
import { serializeRun, startRun } from './tour-model';
import { TOUR_KEY } from './tour-store';
import { tourScreen } from './tour';

/** A result card takes the focus on its button, past its heading: the button has to say what happened. */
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

/** What a screen reader says after the focused button's name. */
const described = (): string =>
  (document.activeElement?.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ');

const mount = (run: ReturnType<typeof startRun>): void => {
  const host = document.createElement('div');
  document.body.append(host);
  const data = new Map<string, string>([[TOUR_KEY, serializeRun(run)]]);
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS, holdSplash: true }, navigate: () => undefined, randomSeed: () => 7,
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
  });
  screen.mount(host);
  rigs.push(() => { screen.unmount(); });
};

const fought = async (outcome: 'win' | 'lose'): Promise<void> => {
  mount(startRun([A, B, C], 5));
  document.getElementById('tourResumeRun')?.click();
  document.getElementById('tourFight')?.click();
  document.getElementById('tourSplash')?.click();
  await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
  m.results[0]?.({ outcome, pick: {} } as unknown as ArcadeResult);
};

describe('the focused button of a World Tour result card', () => {
  it('reads the defeat card, then the game over card', async () => {
    await fought('lose');
    expect(described()).toContain('Defeat at Stage 1 of 9');
    expect(described()).toContain('continues left');
    const giveUp = document.getElementById('tourGiveUp');
    giveUp?.click();
    giveUp?.click();
    expect(document.activeElement?.id).toBe('tourAgain');
    expect(described()).toContain('Game over');
    expect(described()).toContain('The tour ended at Stage 1 of 9');
  });

  it('reads the stage reached by a win', async () => {
    await fought('win');
    expect(document.activeElement?.id).toBe('tourFight');
    expect(described()).toBe('Stage 2 of 9');
  });

  it('reads the victory card', () => {
    mount({ ...startRun([A, B, C], 7), stage: 8, status: 'won' });
    expect(document.activeElement?.id).toBe('tourAgain');
    expect(described()).toContain('The tour is complete!');
    expect(described()).toContain('You beat all nine stages');
  });
});
