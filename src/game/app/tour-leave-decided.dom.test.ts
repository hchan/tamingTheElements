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
import { TOUR_KEY, browserTourStorage, loadRun } from './tour-store';

/**
 * A World Tour left (reload, tab close, Back) after a fight is decided but before its screens are done, against the real
 * browser store (only Phaser is faked): a defeat stays a defeat, and the last Bonus Stage waits on the ending.
 */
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
const storage = browserTourStorage();
const rigs: Array<{ unmount: () => void }> = [];

function leave(): void {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
}

/** A fresh page load over the same storage. */
function load(): void {
  leave();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage, randomSeed: () => 1 });
  screen.mount(host);
  rigs.push(screen);
}

const put = (change: Partial<TourRun> = {}): void => { storage?.setItem(TOUR_KEY, serializeRun({ ...startRun(team, 7), ...change })); };
const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
const heading = (): string => $('h1').textContent;
const smashAll = (): void => { document.querySelectorAll<HTMLButtonElement>('#bonusStage .bonusTarget').forEach((b) => { b.click(); }); };
const golds = (): number => loadRewards(storage).gold;
const clears = async (): Promise<number> => {
  const res = await createLocalSaveStore(browserStorage() ?? localStorage, () => 0).load();
  return res.ok ? res.value.tourClears : -1;
};
const matchEnd = (winner: -1 | 0 | 1) => ({ winner, activeSlot: 0, capturedIndices: [] });

/** A page load, Resume and the fight of the saved stage, not yet decided. */
async function resumeFight(): Promise<ArenaLaunch> {
  load();
  $('#tourResumeRun').click();
  const before = h.launches.length;
  $('#tourFight').click();
  $('#tourSplash').click();
  await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
  return h.launches[before] as ArenaLaunch;
}

beforeEach(() => {
  localStorage.clear();
  h.launches.length = 0;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  leave();
  localStorage.removeItem(FIRST_RUN_KEY);
  vi.restoreAllMocks();
});

describe('a defeat left between the knockout and the result screen', () => {
  it.each([1, -1] as const)('is kept (winner %i, a defeat or a draw), and costs one continue once', async (winner) => {
    put({ stage: 4 });
    const launch = await resumeFight();
    launch.onDecided?.(matchEnd(winner));
    load();
    launch.onEnd?.(matchEnd(winner)); // the dead screen's timer changes nothing
    expect(loadRun(storage)).toMatchObject({ stage: 4, continues: TOUR_CONTINUES, status: 'lost' });
    $('#tourResumeRun').click();
    expect(heading()).toBe('Defeat at Stage 5 of 9');
    $('#tourContinue').click();
    expect(loadRun(storage)).toMatchObject({ stage: 4, continues: TOUR_CONTINUES - 1, retries: 1, status: 'playing' });
  });

  it('watched to the result card it is the same one defeat', async () => {
    put({ stage: 4 });
    const launch = await resumeFight();
    launch.onDecided?.(matchEnd(1));
    expect(document.querySelector('#tourLost')).toBeNull(); // the result screen keeps its beat
    launch.onEnd?.(matchEnd(1));
    expect(heading()).toBe('Defeat at Stage 5 of 9');
    expect(loadRun(storage)).toMatchObject({ stage: 4, continues: TOUR_CONTINUES, status: 'lost' });
    $('#tourContinue').click();
    expect(loadRun(storage)).toMatchObject({ continues: TOUR_CONTINUES - 1, retries: 1 });
  });

  it('with no continues left ends the tour', async () => {
    put({ stage: 4, continues: 0 });
    (await resumeFight()).onDecided?.(matchEnd(1));
    load();
    expect($('#tourResume').textContent).toContain('Your last tour ended at stage 5 of 9');
  });

  it('a fight left before the knockout costs nothing', async () => {
    put({ stage: 4 });
    const launch = await resumeFight();
    load();
    launch.onDecided?.(matchEnd(1)); // the screen is gone
    expect(loadRun(storage)).toMatchObject({ stage: 4, continues: TOUR_CONTINUES, status: 'playing' });
  });
});

describe('the Bonus Stage after the ninth win, left before it ended', () => {
  /** The ninth win, left in the beat before the result screen, or once the Bonus Stage is up. */
  async function leaveLast(when: 'in the beat' | 'during the stage'): Promise<void> {
    put({ stage: TOUR_STAGES - 1 });
    const launch = await resumeFight();
    launch.onDecided?.(matchEnd(0));
    if (when === 'during the stage') {
      launch.onEnd?.(matchEnd(0));
      $('#bonusStage .bonusTarget').click();
    }
    load();
  }

  it.each(['in the beat', 'during the stage'] as const)('left %s: the ending offers it, once', async (when) => {
    await leaveLast(when);
    expect(heading()).toBe('The tour is complete!');
    expect(document.activeElement?.id).toBe('tourBonusPlay');
    load(); // still offered on a later visit
    $('#tourBonusPlay').click();
    expect(heading()).toBe('Bonus Stage: Fire');
    smashAll();
    expect(golds()).toBe(1);
    $('#bonusContinue').click();
    expect(heading()).toBe('The tour is complete!');
    expect(document.querySelector('#tourBonusPlay')).toBeNull();
    load();
    expect(heading()).toBe('The tour is complete!');
    expect(document.querySelector('#tourBonusPlay')).toBeNull();
    expect(golds()).toBe(1);
    await vi.waitFor(() => { expect(document.querySelector('#tourClearTitle')).not.toBeNull(); });
    expect(await clears()).toBe(1);
  });

  it('watched straight through: the ending does not offer it again', async () => {
    put({ stage: TOUR_STAGES - 1 });
    const launch = await resumeFight();
    launch.onDecided?.(matchEnd(0));
    launch.onEnd?.(matchEnd(0));
    smashAll();
    $('#bonusContinue').click();
    expect(heading()).toBe('The tour is complete!');
    expect(document.querySelector('#tourBonusPlay')).toBeNull();
  });

  it('another tab started a new tour: the old ending shows that one, and no medal is given', async () => {
    await leaveLast('in the beat');
    put({ seed: 99 });
    $('#tourBonusPlay').click();
    expect(document.querySelector('#bonusStage')).toBeNull();
    expect($('#tourResume').textContent).toContain('stage 1 of 9');
    expect(golds()).toBe(0);
  });
});
