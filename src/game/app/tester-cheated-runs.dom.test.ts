// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { climbRung } from '../platform/climb-record';
import { dailyBest } from '../platform/daily-challenge-record';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { browserStorage, createLocalSaveStore } from '../platform/storage/local-save-store';
import { survivalBest } from '../platform/survival-best';
import { tester } from '../platform/tester/session';
import { ARCADE_RACES } from './arcade-pick';
import { BONUS_KEY, grantReward } from './bonus-stage-store';
import { FIRST_RUN_KEY } from './first-run-hint';
import { tourScreen } from './tour';
import { ladderSeason } from './tour-challenges';
import { TOUR_STAGES, parseRun, serializeRun, startRun } from './tour-model';
import { TOUR_KEY, loadRun } from './tour-store';

/** A run that has used cheats stays out of the player's records until it ends (only Phaser is faked). */
const h = vi.hoisted(() => ({ launches: [] as unknown[] }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: async () => ({
    arcadeSetup: await import('./arcade-setup'),
    phaserConfig: {
      createGame: (_host: unknown, launch: unknown) => {
        h.launches.push(launch);
        return { destroy: () => undefined, events: { once: (_e: string, f: () => void) => { f(); } } };
      },
    },
  }),
}));

const NOW = Date.UTC(2026, 11, 28, 12);
const DAY = '2026-12-28';
const team = ARCADE_RACES.slice(0, 3);
const data = new Map<string, string>();
const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
let screen: { unmount: () => void } | undefined;

function open(): void {
  const host = document.createElement('div');
  document.body.append(host);
  const s = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage, randomSeed: () => 1, now: () => NOW });
  s.mount(host);
  screen = s;
}
/** A fresh page load over the same storage: tester mode is off again. */
function reload(): void {
  screen?.unmount();
  tester.disable();
  document.body.replaceChildren();
  open();
}
const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
async function launched(): Promise<ArenaLaunch> {
  const n = h.launches.length;
  await vi.waitFor(() => { expect(h.launches.length).toBe(n + 1); });
  return h.launches[n] as ArenaLaunch;
}
const press = (sel: string): Promise<ArenaLaunch> => {
  const next = launched();
  $(sel).click();
  return next;
};
/** From the resume card into the stage's fight. */
async function stageFight(): Promise<ArenaLaunch> {
  $('#tourResumeRun').click();
  $('#tourFight').click();
  return press('#tourSplash');
}
const matchEnd = (winner: 0 | 1) => ({ winner, activeSlot: 0, capturedIndices: [] });
const win = (launch: ArenaLaunch): void => { launch.onDecided?.(matchEnd(0)); launch.onEnd?.(matchEnd(0)); };
function smashBonus(): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>('#bonusStage .bonusTarget')) b.click();
}
function finishBonus(): void {
  smashBonus();
  $('#bonusContinue').click();
}
async function winTheVoid(): Promise<void> {
  win(await stageFight());
  finishBonus();
  await vi.dynamicImportSettled();
}
const clears = async (): Promise<number> => {
  const res = await createLocalSaveStore(browserStorage() ?? localStorage, () => 0).load();
  return res.ok ? res.value.tourClears : -1;
};
const storeRun = (stage: number): void => { data.set(TOUR_KEY, serializeRun({ ...startRun(team, 7), stage })); };

beforeEach(() => {
  localStorage.clear();
  data.clear();
  h.launches.length = 0;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  tester.disable();
  localStorage.removeItem(FIRST_RUN_KEY);
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('a cheated World Tour run', () => {
  it('records no clear and no medal after a reload', async () => {
    storeRun(TOUR_STAGES - 2);
    tester.enable();
    open();
    win(await stageFight());
    reload();
    await winTheVoid();
    expect(loadRun(storage)?.status).toBe('won');
    expect(await clears()).toBe(0);
    expect(data.has(BONUS_KEY)).toBe(false);
  });

  it('stays unrecorded when tester mode is turned off before the knockout', async () => {
    storeRun(TOUR_STAGES - 1);
    open();
    tester.enable();
    const fight = await stageFight();
    tester.disable();
    win(fight);
    finishBonus();
    await vi.dynamicImportSettled();
    expect(await clears()).toBe(0);
    expect(data.has(BONUS_KEY)).toBe(false);
  });

  it('says on the Bonus result card that the medal is not saved', async () => {
    storeRun(2);
    open();
    tester.enable();
    const fight = await stageFight();
    tester.disable();
    win(fight);
    smashBonus();
    expect($('.bonusMedals').textContent).toBe(
      'Gold medal earned. Not saved: cheats were used. Saved medals: 0 gold, 0 silver, 0 bronze.',
    );
    expect(data.has(BONUS_KEY)).toBe(false);
  });

  it('stores no medal when tester mode is turned off during the Bonus Stage', async () => {
    storeRun(2);
    tester.enable();
    open();
    win(await stageFight());
    tester.disable();
    smashBonus();
    expect($('.bonusMedals').textContent).toContain('Not saved: cheats were used.');
    expect(data.has(BONUS_KEY)).toBe(false);
  });

  it.each([
    ['gold medal', smashBonus, 'Gold medal earned. Not saved: cheats were used.'],
    ['no medal', () => { vi.advanceTimersByTime(21_000); }, 'No medal this time.'],
  ])('shows only the saved medals while tester mode is on (%s)', async (_name, play, words) => {
    data.set(BONUS_KEY, JSON.stringify({ gold: 0, silver: 2, bronze: 0 }));
    storeRun(2);
    tester.enable();
    open();
    // A first tester medal, held in page memory only, must not be counted either.
    grantReward(storage, 'bronze', 'earlier');
    const fight = await stageFight();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    win(fight);
    play();
    vi.useRealTimers();
    expect($('.bonusMedals').textContent).toContain(words);
    expect($('.bonusMedals').textContent).toContain(' 0 gold, 2 silver, 0 bronze.');
    expect(data.get(BONUS_KEY)).toBe(JSON.stringify({ gold: 0, silver: 2, bronze: 0 }));
  });

  it('records with "Keep cheat progress" on', async () => {
    storeRun(TOUR_STAGES - 2);
    tester.enable();
    open();
    win(await stageFight());
    reload();
    tester.enable();
    tester.setOption('keepProgress', true);
    await winTheVoid();
    await vi.waitFor(async () => { expect(await clears()).toBe(1); });
    expect(data.has(BONUS_KEY)).toBe(true);
  });

  it('records a clean run, and an old save loads as before', async () => {
    storeRun(TOUR_STAGES - 1);
    expect(parseRun(data.get(TOUR_KEY))).toEqual({ ...startRun(team, 7), stage: TOUR_STAGES - 1 });
    open();
    await winTheVoid();
    await vi.waitFor(async () => { expect(await clears()).toBe(1); });
    expect(data.has(BONUS_KEY)).toBe(true);
  });

  it('keeps the usual medal words for a clean run', async () => {
    storeRun(2);
    open();
    win(await stageFight());
    smashBonus();
    expect($('.bonusMedals').textContent).toBe('Gold medal earned. Medals so far: 1 gold, 0 silver, 0 bronze.');
  });
});

describe('a Challenges run with tester mode turned off before it ends', () => {
  beforeEach(() => {
    storeRun(0);
    open();
    $('#tourChallenges').click();
  });

  it('keeps a Survival streak won with cheats out of the best', async () => {
    tester.enable();
    const first = await press('#tourSurvival');
    const second = launched();
    win(first);
    tester.disable();
    win(await second);
    expect(survivalBest()).toBe(0);
  });

  it('keeps the earlier best when cheats come on mid-run', async () => {
    const first = await press('#tourSurvival');
    const second = launched();
    win(first);
    tester.enable();
    tester.disable();
    win(await second);
    expect(survivalBest()).toBe(1);
  });

  it('does not move the Ladder rung', async () => {
    tester.enable();
    const fight = await press('#tourLadder');
    tester.disable();
    win(fight);
    expect(climbRung(ladderSeason(DAY))).toBe(1);
    expect($('.dailyResultNote').textContent).toBe('Not saved: cheats were used.');
  });

  it('does not store a Daily Challenge best', async () => {
    tester.enable();
    const fight = await press('#tourDaily');
    tester.disable();
    win(fight);
    expect(dailyBest(DAY)).toBeUndefined();
    expect($('.dailyResultNote').textContent).toBe('Not saved: cheats were used.');
  });
});
