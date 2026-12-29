// @vitest-environment happy-dom
import type { CharacterId } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';
import { BONUS_STAGE_TICKS, BONUS_TICKS_PER_SECOND } from './bonus-stage-model';
import { loadRewards } from './bonus-stage-store';
import { FIRST_RUN_KEY } from './first-run-hint';
import { tourScreen } from './tour';
import { parseRun, serializeRun, startRun, type TourRun } from './tour-model';
import { TOUR_KEY, loadRun, type TourStorage } from './tour-store';

/** A World Tour interrupted around a Bonus Stage, through the real screen, stage and stores (only Phaser is faked). */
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
const memory: TourStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
let storage: TourStorage = memory;
const rigs: Array<{ unmount: () => void }> = [];
const navigate = vi.fn();

function leave(): void {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
}

/** A fresh page load over the same storage. */
function load(): void {
  leave();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate, storage, randomSeed: () => 1 });
  screen.mount(host);
  rigs.push(screen);
}

const put = (change: Partial<TourRun> = {}): void => { data.set(TOUR_KEY, serializeRun({ ...startRun(team, 7), ...change })); };
const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
const heading = (): string => $('h1').textContent;
const resume = (): void => {
  load();
  $('#tourResumeRun').click();
};
const smashAll = (): void => { document.querySelectorAll<HTMLButtonElement>('#bonusStage .bonusTarget').forEach((b) => { b.click(); }); };
const golds = (): number => loadRewards(storage).gold;
const status = (): string => $('#bonusStage .bonusStatus').textContent;

async function startFight(): Promise<ArenaLaunch> {
  const before = h.launches.length;
  $('#tourFight').click();
  $('#tourSplash').click();
  await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
  return h.launches[before] as ArenaLaunch;
}
const won = { winner: 0, activeSlot: 0, capturedIndices: [] } as const;

/** A page load, Resume and the won fight of `stage` (0-based), up to the knockout only. */
async function knockOut(stage: number): Promise<ArenaLaunch> {
  put({ stage });
  resume();
  const launch = await startFight();
  launch.onDecided?.(won);
  return launch;
}

beforeEach(() => {
  localStorage.clear();
  data.clear();
  storage = memory;
  h.launches.length = 0;
  navigate.mockClear();
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  leave();
  localStorage.removeItem(FIRST_RUN_KEY);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a Bonus Stage the player left before it ended', () => {
  it.each([[2, 'Ice', 4], [5, 'Earth', 7]] as const)(
    'left between the knockout and the result screen (stage index %i): Resume plays it, once',
    async (stage, element, next) => {
      const launch = await knockOut(stage);
      load();
      launch.onEnd?.(won); // the dead screen's timer changes nothing
      expect(document.querySelector('#bonusStage')).toBeNull();
      expect($('#tourResume').textContent).toContain(`stage ${String(next)} of 9`);
      $('#tourResumeRun').click();
      expect(heading()).toBe(`Bonus Stage: ${element}`);
      smashAll();
      expect(golds()).toBe(1);
      $('#bonusContinue').click();
      expect(heading()).toBe(`Stage ${String(next)} of 9`);
      resume();
      expect(heading()).toBe(`Stage ${String(next)} of 9`);
      expect(golds()).toBe(1);
    },
  );

  it('reload during the stage: it starts again, and the medal is given when it ends', async () => {
    (await knockOut(2)).onEnd?.(won);
    $('#bonusStage .bonusTarget').click();
    resume();
    expect(status()).toBe('Time 20 s, score 0');
    expect(golds()).toBe(0);
    smashAll();
    expect(golds()).toBe(1);
    load(); // on the result card, before Continue
    $('#tourResumeRun').click();
    expect(heading()).toBe('Stage 4 of 9');
    expect(golds()).toBe(1);
  });

  it('Escape pauses it; Quit to menu leaves and the stage waits; the abandoned one never finishes', async () => {
    const launch = await knockOut(2);
    vi.useFakeTimers();
    launch.onEnd?.(won);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(navigate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(status()).toBe('Time 20 s, score 0, paused');
    expect($('#pauseExit').getAttribute('href')).toBe('#main');
    const left = $('#bonusStage');
    leave(); // what the router does when the link changes the address
    expect(document.querySelector('#pauseOverlay')).toBeNull();
    vi.advanceTimersByTime(60_000);
    left.querySelectorAll<HTMLButtonElement>('.bonusTarget').forEach((b) => { b.click(); });
    expect(golds()).toBe(0);
    resume();
    expect(document.querySelector('#bonusStage')).not.toBeNull();
    vi.advanceTimersByTime((BONUS_STAGE_TICKS / BONUS_TICKS_PER_SECOND) * 1000);
    expect(heading()).toBe('Bonus Stage: No reward');
    $('#bonusContinue').click();
    expect(heading()).toBe('Stage 4 of 9');
    resume();
    expect(heading()).toBe('Stage 4 of 9');
  });

  it('New tour keeps it owed until Start tour replaces the run', async () => {
    await knockOut(2);
    load();
    $('#tourNew').click();
    resume();
    expect(document.querySelector('#bonusStage')).not.toBeNull();
    load();
    $('#tourNew').click();
    $('#tourPick form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    expect(heading()).toBe('Stage 1 of 9');
    resume();
    expect(heading()).toBe('Stage 1 of 9');
  });

  it('storage that stops taking writes: the stage plays, says the medal was not saved, and the tour goes on', async () => {
    await knockOut(2);
    storage = { ...memory, setItem: () => { throw new Error('quota'); } };
    resume();
    smashAll();
    expect($('#bonusResult').textContent).toContain('could not be saved');
    $('#bonusContinue').click();
    expect(heading()).toBe('Stage 4 of 9');
  });

  it('storage that throws on everything: three wins, the stage and the next card', async () => {
    const broken = (): never => { throw new Error('blocked'); };
    storage = { getItem: broken, setItem: broken, removeItem: broken };
    load();
    $('#tourPick form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    for (let i = 0; i < 3; i++) {
      const launch = await startFight();
      launch.onDecided?.(won);
      launch.onEnd?.(won);
    }
    smashAll();
    $('#bonusContinue').click();
    expect(heading()).toBe('Stage 4 of 9');
  });
});

describe('a Bonus Stage open in two tabs', () => {
  it('pays one medal: the tab that finishes second is told it was already finished', async () => {
    (await knockOut(2)).onEnd?.(won);
    const first = $('#bonusStage');
    const host = document.createElement('div');
    document.body.prepend(host);
    const second = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate, storage, randomSeed: () => 1 });
    second.mount(host);
    rigs.push(second);
    $('#tourResumeRun').click();
    host.querySelectorAll<HTMLButtonElement>('.bonusTarget').forEach((b) => { b.click(); });
    expect(golds()).toBe(1);
    host.remove(); // the second tab is closed again
    first.querySelectorAll<HTMLButtonElement>('.bonusTarget').forEach((b) => { b.click(); });
    expect(golds()).toBe(1);
    expect($('#bonusResult').textContent).toContain('already finished in another tab. Medals so far: 1 gold');
  });

  it('gives one try: a finish with no medal in one tab leaves none to win in the other', async () => {
    (await knockOut(2)).onEnd?.(won);
    const first = $('#bonusStage');
    const host = document.createElement('div');
    document.body.prepend(host);
    const second = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate, storage, randomSeed: () => 1 });
    second.mount(host);
    rigs.push(second);
    vi.useFakeTimers();
    $('#tourResumeRun').click();
    first.remove(); // the first tab waits while the second runs out its clock
    vi.advanceTimersByTime((BONUS_STAGE_TICKS / BONUS_TICKS_PER_SECOND) * 1000);
    expect(heading()).toBe('Bonus Stage: No reward');
    host.remove();
    document.body.append(first);
    first.querySelectorAll<HTMLButtonElement>('.bonusTarget').forEach((b) => { b.click(); });
    expect(golds()).toBe(0);
    expect($('#bonusResult').textContent).toContain('already finished in another tab. Medals so far: 0 gold');
  });
});

describe('saves from before', () => {
  it.each([3, 6])('a run at stage index %i with no note of an owed stage goes straight to the fight', (stage) => {
    put({ stage });
    resume();
    expect(heading()).toBe(`Stage ${String(stage + 1)} of 9`);
  });

  it('a note that does not fit the run is ignored', () => {
    const base = { ...startRun(team, 7), stage: 3 };
    for (const bad of [{ bonusOwed: 'yes' }, { stage: 4, bonusOwed: true }, { status: 'over', stage: 8, bonusOwed: true }]) {
      expect(parseRun(JSON.stringify({ v: 2, ...base, ...bad }))).not.toHaveProperty('bonusOwed');
    }
  });

  it('a version 1 run is still there after it has been resumed and the page reloaded', () => {
    data.set(TOUR_KEY, JSON.stringify({ v: 1, seed: 7, hero: team, stage: 3, continues: 2, status: 'playing' }));
    resume();
    expect(heading()).toBe('Stage 4 of 9');
    resume();
    expect(heading()).toBe('Stage 4 of 9');
    expect(loadRun(storage)).toMatchObject({ stage: 3, continues: 2 });
  });
});

describe('the Bonus Stage elements', () => {
  it('differ from run to run, so that each of the four comes up on the first one', async () => {
    const seen: string[] = [];
    for (const seed of [0, 0x40000000, 0x80000000, 0xc0000000]) {
      put({ stage: 2, seed });
      resume();
      const launch = await startFight();
      launch.onDecided?.(won);
      launch.onEnd?.(won);
      seen.push(heading());
    }
    expect(seen.sort()).toEqual(['Air', 'Earth', 'Fire', 'Ice'].map((e) => `Bonus Stage: ${e}`));
  });
});
