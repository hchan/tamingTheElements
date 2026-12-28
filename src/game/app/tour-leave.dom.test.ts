// @vitest-environment happy-dom
import type { CharacterId } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { browserStorage, createLocalSaveStore } from '../platform/storage/local-save-store';
import { ARCADE_RACES } from './arcade-pick';
import { loadRewards } from './bonus-stage-store';
import { FIRST_RUN_KEY } from './first-run-hint';
import { tourScreen } from './tour';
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

/** A fresh page load over the same storage. */
function load(): void {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage, randomSeed: () => 1 });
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
