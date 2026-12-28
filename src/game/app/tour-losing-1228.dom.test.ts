// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { FIRST_RUN_KEY } from './first-run-hint';
import { ARCADE_RACES } from './arcade-pick';
import { TOUR_KEY, loadRun } from './tour-store';
import { serializeRun, startRun, type TourRun } from './tour-model';
import { tourScreen } from './tour';
import type { ArcadeResult } from './arcade-setup';

// What World Tour and its Challenges tell a player who draws or keeps losing. The arena is faked, as in tour.fight-wiring.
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
const DRAW = 'The fight was a draw, and a draw counts as a defeat.';
const FRESH: TourRun = startRun([A, B, C], 5);

const memory = (): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void; data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};
const $ = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing`);
  return e;
};
const result = (outcome: ArcadeResult['outcome']): ArcadeResult => ({ outcome, pick: {} }) as unknown as ArcadeResult;
const rigs: Array<{ unmount: () => void }> = [];
const heading = (): string => document.querySelector('h1')?.textContent ?? '';
const text = (selector: string): string => document.querySelector(selector)?.textContent ?? '';

function mount(saved?: TourRun, survivalBest?: number): ReturnType<typeof memory> {
  const host = document.createElement('div');
  document.body.append(host);
  const storage = memory();
  if (saved) storage.data.set(TOUR_KEY, serializeRun(saved));
  const survivalStore = memory();
  if (survivalBest !== undefined) survivalStore.data.set('tte.survivalBest', String(survivalBest));
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS, holdSplash: true }, navigate: vi.fn(), storage, randomSeed: () => 7, now: () => Date.UTC(2026, 11, 16, 12),
    dailyStore: memory(), climbStore: memory(), survivalStore,
  });
  screen.mount(host);
  rigs.push(screen);
  return storage;
}

/** Ends the running fight. */
async function finish(outcome: ArcadeResult['outcome']): Promise<void> {
  await vi.waitFor(() => { expect(m.results.length).toBeGreaterThan(0); });
  m.results.pop()?.(result(outcome));
}

async function stageFight(run: TourRun, outcome: ArcadeResult['outcome']): Promise<ReturnType<typeof memory>> {
  const storage = mount(run);
  $('tourResumeRun').click();
  $('tourFight').click();
  $('tourSplash').click();
  await finish(outcome);
  return storage;
}

async function challenge(button: string, outcome: ArcadeResult['outcome']): Promise<void> {
  $('tourChallenges').click();
  $(button).click();
  await finish(outcome);
  expect(heading()).toBe('Challenges');
}

beforeEach(() => {
  m.results.length = 0;
  localStorage.removeItem(FIRST_RUN_KEY);
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  localStorage.removeItem(FIRST_RUN_KEY);
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('a drawn fight against the computer says why it counts as a defeat', () => {
  it('on the World Tour defeat card', async () => {
    const storage = await stageFight(FRESH, 'draw');
    expect(loadRun(storage)?.status).toBe('lost');
    expect(heading()).toContain('Defeat at Stage 1');
    await vi.waitFor(() => { expect(text('.gaveUpNote')).toBe(DRAW); });
  });

  it('and a plain defeat says nothing of a draw', async () => {
    await stageFight(FRESH, 'lose');
    expect(document.querySelector('.gaveUpNote')).toBeNull();
  });

  it.each(['tourDaily', 'tourSurvival', 'tourLadder'])('beside the result of %s', async (button) => {
    mount();
    await challenge(button, 'draw');
    expect(text('.dailyResultNote')).toContain(DRAW);
  });

  it('a Survival draw names the best streak once', async () => {
    mount(undefined, 3);
    await challenge('tourSurvival', 'draw');
    expect(text('.dailyResultNote')).toBe(`${DRAW} Best: 3 wins`);
    expect($('tourChallengesCard').textContent.split('Best: 3 wins')).toHaveLength(2);
  });
});

describe('a player who keeps losing', () => {
  it('a Ladder loss on the lowest rung of a tier is not praised', async () => {
    mount();
    await challenge('tourLadder', 'lose');
    expect(text('.dailyResultNote')).toBe('No rung lost: this is the lowest rung of your tier.');
  });

  it('the Game Over card says no continues were left when that is why it ended', () => {
    mount({ ...FRESH, continues: 0, status: 'lost' });
    $('tourResumeRun').click();
    $('tourGiveUp').click();
    expect($('tourOver').textContent).toContain('Stage 1 of 9: no continues were left.');
    expect($('tourOver').textContent).not.toContain('gave up');
  });

  it('the Game Over card says the player gave up when continues were left', async () => {
    await stageFight(FRESH, 'lose');
    $('tourGiveUp').click();
    $('tourGiveUp').click();
    expect($('tourOver').textContent).toContain('Stage 1 of 9: you gave up.');
    expect($('tourOver').textContent).not.toContain('no continues');
  });
});
