// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { FIRST_RUN_KEY } from './first-run-hint';
import { ARCADE_RACES } from './arcade-pick';
import { TOUR_KEY, loadRun } from './tour-store';
import { TOUR_CONTINUES, TOUR_STAGES, serializeRun, startRun, type TourRun } from './tour-model';
import { tourScreen } from './tour';
import type { ArcadeResult } from './arcade-setup';

// Moved from tests/e2e/tour.spec.ts and tour-challenges-ladder.spec.ts: what the Tour does with a finished fight (a win saves and shows
// the next stage card, a ladder win or loss moves the rung and says so), with the arena itself faked so no browser or Phaser is needed.
const m = vi.hoisted(() => ({ results: [] as Array<(r: ArcadeResult) => void>, created: 0 }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: () => Promise.resolve({ arcadeSetup: { arcadeLaunch: vi.fn() }, phaserConfig: {
    createGame: () => { m.created++; return { destroy: () => undefined, events: { once: (_e: string, fn: () => void) => { fn(); } } }; },
  } }),
}));
vi.mock('./tour-arena', () => ({
  launchArena: (o: { onResult: (r: ArcadeResult) => void }) => { m.results.push(o.onResult); return {}; },
}));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));

const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');
const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
const SEASON = '2026-S4';

const memory = (): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void; data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};
const $ = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing`);
  return e;
};
const result = (outcome: 'win' | 'loss'): ArcadeResult => ({ outcome, pick: {} }) as unknown as ArcadeResult;
const rigs: Array<{ unmount: () => void }> = [];
const heading = (): string => document.querySelector('h1')?.textContent ?? '';

function mount(saved?: TourRun): { storage: ReturnType<typeof memory>; climb: ReturnType<typeof memory> } {
  const host = document.createElement('div');
  document.body.append(host);
  const storage = memory();
  if (saved) storage.data.set(TOUR_KEY, serializeRun(saved));
  const climb = memory();
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS, holdSplash: true }, navigate: vi.fn(), storage, randomSeed: () => 7, now: () => NOW,
    dailyStore: memory(), climbStore: climb, survivalStore: memory(),
  });
  screen.mount(host);
  rigs.push(screen);
  return { storage, climb };
}

beforeEach(() => {
  m.results.length = 0;
  m.created = 0;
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

describe('Tour fight to next card', () => {
  const fresh: TourRun = startRun([A, B, C], 5);

  it('Fight, click the splash, then a win saves stage 2 and shows its card, which Resume offers again', async () => {
    const { storage } = mount(fresh);
    $('tourResumeRun').click();
    expect(heading()).toBe(`Stage 1 of ${String(TOUR_STAGES)}`);
    $('tourFight').click();
    $('tourSplash').click();
    await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
    // The battle shows the stage and continues chip in the fight corner.
    expect($('tourHudStage').textContent).toBe(`Stage 1 of ${String(TOUR_STAGES)} ${String(TOUR_CONTINUES)} continues left`);
    m.results[0]?.(result('win'));
    expect(heading()).toBe(`Stage 2 of ${String(TOUR_STAGES)}`);
    expect(loadRun(storage)?.stage).toBe(1);
    // A reload (a fresh mount over the same storage) offers the run and lands on the same card.
    for (const s of rigs.splice(0)) s.unmount();
    document.body.replaceChildren();
    mount(loadRun(storage));
    expect($('tourResume').textContent).toContain(`stage 2 of ${String(TOUR_STAGES)}`);
    $('tourResumeRun').click();
    expect(heading()).toBe(`Stage 2 of ${String(TOUR_STAGES)}`);
  });

  it('a loss saves a lost run and offers Continue or Give up instead of the next stage', async () => {
    const { storage } = mount(fresh);
    $('tourResumeRun').click();
    $('tourFight').click();
    $('tourSplash').click();
    await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
    m.results[0]?.(result('loss'));
    expect(loadRun(storage)?.status).toBe('lost');
    expect(heading()).not.toBe(`Stage 2 of ${String(TOUR_STAGES)}`);
    expect(document.getElementById('tourContinue')).not.toBeNull();
  });

  it('a result that arrives after leaving the battle is ignored', async () => {
    const { storage } = mount(fresh);
    $('tourResumeRun').click();
    $('tourFight').click();
    $('tourSplash').click();
    await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
    rigs[0]?.unmount();
    m.results[0]?.(result('win'));
    expect(loadRun(storage)?.stage).toBe(0);
  });
});

describe('Ladder fight result', () => {
  async function fightLadder(climb: ReturnType<typeof memory>, outcome: 'win' | 'loss', rung?: number): Promise<void> {
    if (rung !== undefined) climb.data.set('tte.climb', JSON.stringify({ season: SEASON, rung }));
    $('tourChallenges').click();
    expect(heading()).toBe('Challenges');
    $('tourLadder').click();
    await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
    m.results[0]?.(result(outcome));
    m.results.length = 0;
  }
  const card = (): string => $('tourChallengesCard').textContent;

  it('the Challenges card opens with Daily, Survival and Ladder enabled at rung 1', () => {
    mount();
    $('tourChallenges').click();
    for (const id of ['tourDaily', 'tourSurvival', 'tourLadder']) expect(($(id) as HTMLButtonElement).disabled).toBe(false);
    expect(card()).toContain('Rung 1 of 20');
  });

  it('a win climbs rung 1 to 2, saves it and shows the share line once with "Up a rung!"', async () => {
    const rig = mount();
    await fightLadder(rig.climb, 'win');
    expect(heading()).toBe('Challenges');
    expect(document.querySelector('.dailyResultLine')?.textContent).toBe(`Ladder ${SEASON}: rung 2 of 20`);
    expect(card()).toContain('Up a rung!');
    expect(card()).toContain('Rung 2 of 20');
    expect(JSON.parse(rig.climb.data.get('tte.climb') ?? 'null')).toEqual({ season: SEASON, rung: 2 });
  });

  it('a loss from rung 2 drops to rung 1 (the tier floor) and says "Down a rung."', async () => {
    const { climb } = mount();
    await fightLadder(climb, 'loss', 2);
    expect(document.querySelector('.dailyResultLine')?.textContent).toMatch(/rung 1 of 20$/);
    expect(card()).toContain('Down a rung.');
    expect(JSON.parse(climb.data.get('tte.climb') ?? 'null')).toEqual({ season: SEASON, rung: 1 });
  });

  it('a loss on the floor holds the tier', async () => {
    const { climb } = mount();
    await fightLadder(climb, 'loss', 1);
    expect(card()).toContain('No rung lost: this is the lowest rung of your tier.');
  });

  it('a result card has the keys on its gold action', async () => {
    mount();
    $('tourChallenges').click();
    $('tourDaily').click();
    await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
    m.results[0]?.(result('win'));
    expect($('tourDaily').classList.contains('tourPanelCta')).toBe(true);
    expect(document.activeElement).toBe($('tourDaily'));
  });

  it('Back from the result returns to the picker with its Start button', async () => {
    const { climb } = mount();
    await fightLadder(climb, 'win');
    $('tourChallengesBack').click();
    expect(document.getElementById('tourStart')).not.toBeNull();
  });
});

describe('the computer giving up in World Tour', () => {
  const LINE = 'The computer gave up.';
  const gaveUp = { ...result('win'), gaveUp: true } as ArcadeResult;
  const note = (): HTMLElement | null => document.querySelector('.gaveUpNote');
  /** Ends the running fight with `r`. */
  async function finish(r: ArcadeResult): Promise<void> {
    await vi.waitFor(() => { expect(m.results.length).toBeGreaterThan(0); });
    m.results.at(-1)?.(r);
  }
  async function stageFight(run: TourRun, r: ArcadeResult): Promise<void> {
    mount(run);
    $('tourResumeRun').click();
    $('tourFight').click();
    $('tourSplash').click();
    await finish(r);
  }

  it('says so under the heading of the next stage card', async () => {
    await stageFight(startRun([A, B, C], 5), gaveUp);
    expect(heading()).toBe(`Stage 2 of ${String(TOUR_STAGES)}`);
    expect(document.querySelector('h1')?.nextElementSibling).toBe(note());
    expect(note()?.getAttribute('role')).toBe('status');
    await vi.waitFor(() => { expect(note()?.textContent).toBe(LINE); });
  });

  it('says so on the Bonus Stage that follows a third win', async () => {
    await stageFight({ ...startRun([A, B, C], 5), stage: 2 }, gaveUp);
    expect(document.getElementById('bonusStage')).not.toBeNull();
    await vi.waitFor(() => { expect(note()?.textContent).toBe(LINE); });
  });

  it('says so beside the Ladder and Daily Challenge result', async () => {
    mount();
    $('tourChallenges').click();
    $('tourLadder').click();
    await finish(gaveUp);
    expect(document.querySelector('.dailyResultNote')?.textContent).toBe(`${LINE} Up a rung!`);
    m.results.length = 0;
    $('tourDaily').click();
    await finish(gaveUp);
    expect(document.querySelector('.dailyResultNote')?.textContent.startsWith(LINE)).toBe(true);
  });

  it('says so over the next Survival round, which starts with no result screen, then takes it away', async () => {
    mount();
    $('tourChallenges').click();
    $('tourSurvival').click();
    await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
    expect(note()).toBeNull();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      m.results[0]?.(gaveUp);
      for (let i = 0; i < 20; i++) await Promise.resolve();
      await vi.advanceTimersByTimeAsync(200);
      expect(m.results).toHaveLength(2);
      expect(note()?.textContent).toBe('The computer gave up the last round.');
      expect(note()?.closest('#game')).not.toBeNull();
      await vi.advanceTimersByTimeAsync(6000);
      expect(note()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('says nothing after any other win or a loss', async () => {
    await stageFight(startRun([A, B, C], 5), result('win'));
    expect(heading()).toBe(`Stage 2 of ${String(TOUR_STAGES)}`);
    expect(note()).toBeNull();
    for (const s of rigs.splice(0)) s.unmount();
    document.body.replaceChildren();
    m.results.length = 0;
    mount();
    $('tourChallenges').click();
    $('tourLadder').click();
    await finish(result('loss'));
    expect($('tourChallengesCard').textContent).not.toContain('gave up');
  });
});
