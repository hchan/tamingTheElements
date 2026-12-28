// @vitest-environment happy-dom
import type { CharacterId } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { climbRung, recordClimbRung } from '../platform/climb-record';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { practicePointerWanted } from '../platform/practice-pointer';
import { browserStorage, createLocalSaveStore } from '../platform/storage/local-save-store';
import { survivalBest } from '../platform/survival-best';
import { loadRewards } from './bonus-stage-store';
import { arcadeLaunch } from './arcade-setup';
import { ARCADE_RACES, DEFAULT_PICK } from './arcade-pick';
import { FIRST_RUN_KEY } from './first-run-hint';
import { touchButtons } from './touch-controls';
import { launchArena } from './tour-arena';
import { tourScreen } from './tour';
import { ladderSeason } from './tour-challenges';
import { TOUR_CONTINUES, TOUR_STAGES, serializeRun, startRun, type TourRun } from './tour-model';
import { TOUR_KEY, loadRun } from './tour-store';

/** Leaving the World Tour (reload, tab close, Back) at awkward moments, through the real screen and fight setup (only Phaser is faked). */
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

const team: CharacterId[] = ARCADE_RACES.slice(0, 3);
const data = new Map<string, string>();
const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
const rigs: Array<{ unmount: () => void }> = [];
const NOW = Date.UTC(2026, 11, 28, 12);
let now = NOW;

/** A fresh page load over the same storage. */
function load(): void {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage, randomSeed: () => 1, now: () => now });
  screen.mount(host);
  rigs.push(screen);
}

const put = (change: Partial<TourRun> = {}): void => { data.set(TOUR_KEY, serializeRun({ ...startRun(team, 7), ...change })); };
const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};

async function startFight(): Promise<ArenaLaunch> {
  const before = h.launches.length;
  $('#tourFight').click();
  $('#tourSplash').click();
  await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
  return h.launches[before] as ArenaLaunch;
}
/** A page load, Resume, and the fight of the saved stage. */
async function resumeFight(): Promise<ArenaLaunch> {
  load();
  $('#tourResumeRun').click();
  return startFight();
}
const matchEnd = (winner: 0 | 1) => ({ winner, activeSlot: 0, capturedIndices: [] });
/** The knockout: the match card is up, the result screen comes 1.6 s later (`onEnd`). */
const knockout = (launch: ArenaLaunch, winner: 0 | 1): void => { launch.onDecided?.(matchEnd(winner)); };
const resultBeatOver = (launch: ArenaLaunch, winner: 0 | 1): void => { launch.onEnd?.(matchEnd(winner)); };

const clears = async (): Promise<number> => {
  const res = await createLocalSaveStore(browserStorage() ?? localStorage, () => 0).load();
  return res.ok ? res.value.tourClears : -1;
};

beforeEach(() => {
  localStorage.clear();
  data.clear();
  h.launches.length = 0;
  now = NOW;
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

describe('leaving between the knockout and the result screen', () => {
  it('keeps a won stage: the next visit offers the following one', async () => {
    put();
    const launch = await resumeFight();
    knockout(launch, 0);
    load(); // reload, tab close or Back before the result screen
    resultBeatOver(launch, 0); // the dead screen's timer changes nothing
    expect(loadRun(storage)).toMatchObject({ stage: 1, continues: TOUR_CONTINUES, status: 'playing' });
    expect($('#tourResume').textContent).toContain('stage 2 of 9');
  });

  it('keeps the won tour and counts it once, with the count still being written', async () => {
    put({ stage: TOUR_STAGES - 1 });
    const launch = await resumeFight();
    knockout(launch, 0);
    load(); // at once: the save of the clear has not landed yet
    expect($('h1').textContent).toBe('The tour is complete!');
    await vi.waitFor(() => { expect(document.querySelector('#tourClearTitle')).not.toBeNull(); });
    load();
    await vi.waitFor(() => { expect(document.querySelector('#tourClearTitle')).not.toBeNull(); });
    expect(await clears()).toBe(1);
  });

  it('counts a watched win once, and still plays the Bonus Stage after a third win', async () => {
    put({ stage: 2 });
    const third = await resumeFight();
    knockout(third, 0);
    expect(document.querySelector('#bonusStage')).toBeNull(); // the result screen keeps its beat
    resultBeatOver(third, 0);
    expect(document.querySelector('#bonusStage')).not.toBeNull();
    expect(loadRun(storage)).toMatchObject({ stage: 3, status: 'playing' });

    put({ stage: TOUR_STAGES - 1 });
    const last = await resumeFight();
    knockout(last, 0);
    resultBeatOver(last, 0);
    document.querySelectorAll<HTMLButtonElement>('#bonusStage .bonusTarget').forEach((b) => { b.click(); });
    document.getElementById('bonusContinue')?.click();
    await vi.waitFor(() => { expect(document.querySelector('#tourClearTitle')).not.toBeNull(); });
    expect(await clears()).toBe(1);
  });
});

describe('leaving on a result screen', () => {
  it('Continue pressed twice spends one continue, and the eased retry is what a later visit offers', async () => {
    put({ stage: 4 });
    const launch = await resumeFight();
    knockout(launch, 1);
    resultBeatOver(launch, 1);
    const button = $('#tourContinue');
    button.click();
    button.click();
    expect(loadRun(storage)).toMatchObject({ stage: 4, continues: TOUR_CONTINUES - 1, retries: 1, status: 'playing' });
    load();
    $('#tourResumeRun').click();
    expect($('[data-fact="difficulty"]').textContent).toContain('easier for this retry');
    expect($('[data-fact="continues"]').textContent).toContain('2 of 3');
  });

  it('after a Bonus Stage the medal is kept once and the stage is not replayed', async () => {
    put({ stage: 2 });
    const launch = await resumeFight();
    resultBeatOver(launch, 0);
    document.querySelectorAll<HTMLButtonElement>('#bonusStage .bonusTarget').forEach((b) => { b.click(); });
    expect(document.querySelector('#bonusResult')).not.toBeNull();
    load(); // before Continue
    expect(loadRewards(storage)).toEqual({ gold: 1, silver: 0, bronze: 0 });
    $('#tourResumeRun').click();
    expect($('h1').textContent).toBe('Stage 4 of 9');
  });
});

/** A Challenges fight (Daily, Survival, Ladder), opened from the resume card of a saved tour. */
async function challenge(id: '#tourDaily' | '#tourSurvival' | '#tourLadder'): Promise<ArenaLaunch> {
  openChallenges();
  return next(() => { $(id).click(); });
}
/** The launch that `act` brings up. */
async function next(act: () => void): Promise<ArenaLaunch> {
  const before = h.launches.length;
  act();
  await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
  return h.launches[before] as ArenaLaunch;
}
function openChallenges(): void {
  put();
  load();
  $('#tourChallenges').click();
}
const resultLine = (): string | undefined => document.querySelector('.dailyResultLine')?.textContent ?? undefined;
const resultNote = (): string | undefined => document.querySelector('.dailyResultNote')?.textContent ?? undefined;
const season = ladderSeason('2026-12-28');

describe('leaving a Challenges fight between the knockout and the result screen', () => {
  it.each([[0, 'Victory'], [1, 'Defeat']] as const)('Daily Challenge: the day keeps the result (winner %i)', async (winner, word) => {
    const fight = await challenge('#tourDaily');
    now = NOW + 10_000;
    knockout(fight, winner);
    openChallenges();
    resultBeatOver(fight, winner);
    expect($('#tourChallengesCard').textContent).toContain(`${word} in 10s`);
  });

  it.each([[0, 4], [1, 2]] as const)('Ladder: the rung moves, so a lost rung is not replayed (winner %i)', async (winner, rung) => {
    recordClimbRung(season, 3);
    const fight = await challenge('#tourLadder');
    knockout(fight, winner);
    openChallenges();
    resultBeatOver(fight, winner);
    expect(climbRung(season)).toBe(rung);
    expect($('#tourChallengesCard').textContent).toContain(`Rung ${String(rung)} of 20`);
  });

  it('Survival: the streak keeps the round just won', async () => {
    const fight = await challenge('#tourSurvival');
    expect(fight.onRestart).toBeUndefined();
    knockout(fight, 0);
    openChallenges();
    resultBeatOver(fight, 0);
    expect(survivalBest()).toBe(1);
    expect($('#tourChallengesCard').textContent).toContain('Best: 1 win');
  });
});

describe('a Challenges fight watched to its result card', () => {
  it('Daily Challenge: the time is that of the knockout, stored once', async () => {
    const fight = await challenge('#tourDaily');
    now = NOW + 10_000;
    knockout(fight, 0);
    now = NOW + 11_600;
    resultBeatOver(fight, 0);
    expect(resultLine()).toContain('Victory in 10s');
    expect(resultNote()).toBeUndefined();
  });

  it.each([[0, 4, 'Up a rung!'], [1, 2, 'Down a rung.']] as const)('Ladder: one rung only, and the card says so (winner %i)', async (winner, rung, said) => {
    recordClimbRung(season, 3);
    const fight = await challenge('#tourLadder');
    knockout(fight, winner);
    resultBeatOver(fight, winner);
    expect(climbRung(season)).toBe(rung);
    expect(resultNote()).toBe(said);
  });

  it('Survival: a first run still ends on "New best!" although each round is stored at its knockout', async () => {
    const first = await challenge('#tourSurvival');
    knockout(first, 0);
    const second = await next(() => { resultBeatOver(first, 0); });
    knockout(second, 1);
    resultBeatOver(second, 1);
    expect(resultLine()).toBe('Survival: 1 win');
    expect(resultNote()).toBe('New best!');
    expect(survivalBest()).toBe(1);
  });
});

describe('the knockout and the result screen agree', () => {
  it.each([[0, 'win'], [1, 'lose'], [-1, 'draw']] as const)('winner %i is a %s for both, so a result stored early is the one shown', (winner, outcome) => {
    const decided = vi.fn();
    const onResult = vi.fn();
    const launch = launchArena({ arcadeLaunch, pick: DEFAULT_PICK, seed: 1, rush: false, cc: false, buttons: touchButtons(1, [false]), onDecided: decided, onResult });
    const end = { winner, activeSlot: 0, capturedIndices: [] };
    launch.onDecided?.(end);
    // A won fight ends the main menu's pointer for new players already here.
    expect(practicePointerWanted()).toBe(winner !== 0);
    launch.onEnd?.(end);
    expect(decided).toHaveBeenCalledExactlyOnceWith(outcome);
    expect(onResult.mock.calls).toMatchObject([[{ outcome }]]);
  });
});
