// @vitest-environment happy-dom
/**
 * Two tabs share the browser's localStorage but not memory. A tab left behind must not write its old World Tour run or
 * Ladder rung over what the other tab has done since. The other tab is played by writing the real store directly.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { climbRung, recordClimbRung } from '../platform/climb-record';
import { ARCADE_RACES } from './arcade-pick';
import type { ArcadeResult } from './arcade-setup';
import { FIRST_RUN_KEY } from './first-run-hint';
import { tourScreen } from './tour';
import { TOUR_STAGES, startRun, type TourRun } from './tour-model';
import { TOUR_NOTE_ID } from './tour-save-note';
import { browserTourStorage, clearRun, loadRun, saveRun } from './tour-store';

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
const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
const SEASON = '2026-S4';
const FIRST = startRun([A, B, C], 5);
/** Where the other tab has got to: five stages further on. */
const AHEAD: TourRun = { ...FIRST, stage: 5 };

const $ = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing`);
  return e;
};
const result = (outcome: 'win' | 'loss'): ArcadeResult => ({ outcome, pick: {} }) as unknown as ArcadeResult;
const stored = (): TourRun | undefined => loadRun(browserTourStorage());
const otherTabSaves = (run: TourRun): void => { saveRun(browserTourStorage(), run); };
const note = (): string => document.getElementById(TOUR_NOTE_ID)?.textContent ?? '';
const stageOf = (n: number): string => `stage ${String(n)} of ${String(TOUR_STAGES)}`;

const rigs: Array<{ unmount: () => void }> = [];
function mount(): void {
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS, holdSplash: true }, navigate: vi.fn(), storage: browserTourStorage(), randomSeed: () => 7, now: () => NOW,
  });
  screen.mount(host);
  rigs.push(screen);
}

async function startFight(): Promise<void> {
  $('tourFight').click();
  $('tourSplash').click();
  await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
}

beforeEach(() => {
  localStorage.clear();
  m.results.length = 0;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  localStorage.removeItem(FIRST_RUN_KEY);
  localStorage.clear();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('World Tour in a tab left behind', () => {
  it('Resume keeps the further run and offers that one instead', () => {
    otherTabSaves(FIRST);
    mount();
    otherTabSaves(AHEAD);
    $('tourResumeRun').click();
    expect(stored()?.stage).toBe(5);
    expect($('tourResume').textContent).toContain(stageOf(6));
    expect(note()).toContain('changed in another tab');
    // Having shown it, this tab plays on from there.
    $('tourResumeRun').click();
    expect(document.querySelector('h1')?.textContent).toBe(`Stage 6 of ${String(TOUR_STAGES)}`);
    expect(stored()?.stage).toBe(5);
    expect(note()).toBe('');
  });

  it('Fight on an old stage card starts no fight', () => {
    otherTabSaves(FIRST);
    mount();
    $('tourResumeRun').click();
    otherTabSaves(AHEAD);
    $('tourFight').click();
    expect(document.getElementById('tourSplash')).toBeNull();
    expect($('tourResume').textContent).toContain(stageOf(6));
  });

  it('a fight that ends after the other tab moved on does not write over it', async () => {
    otherTabSaves(FIRST);
    mount();
    $('tourResumeRun').click();
    await startFight();
    otherTabSaves(AHEAD);
    m.results[0]?.(result('win'));
    expect(stored()?.stage).toBe(5);
    expect($('tourResume').textContent).toContain(stageOf(6));
  });

  it('New tour on an old victory card does not forget the run the other tab started', () => {
    otherTabSaves({ ...FIRST, stage: TOUR_STAGES - 1, status: 'won' });
    mount();
    otherTabSaves(AHEAD);
    $('tourAgain').click();
    expect(stored()?.stage).toBe(5);
    expect($('tourResume').textContent).toContain(stageOf(6));
  });

  it('Back from Challenges shows the run as the other tab left it, not as it was on arriving', () => {
    otherTabSaves(FIRST);
    mount();
    $('tourChallenges').click();
    otherTabSaves(AHEAD);
    $('tourChallengesBack').click();
    expect($('tourResume').textContent).toContain(stageOf(6));
    expect(stored()?.stage).toBe(5);
  });

  it('a run the other tab forgot is not brought back', () => {
    otherTabSaves(FIRST);
    mount();
    clearRun(browserTourStorage());
    $('tourResumeRun').click();
    expect(stored()).toBeUndefined();
    expect(document.getElementById('tourPick')).not.toBeNull();
  });
});

describe('a drawn World Tour fight', () => {
  it('still says why on the defeat card after a reload, once, and a later defeat does not', async () => {
    otherTabSaves(FIRST);
    mount();
    $('tourResumeRun').click();
    await startFight();
    m.results[0]?.(result('draw' as 'loss'));
    const drawn = async (): Promise<void> => {
      expect(document.querySelectorAll('#tourLost .gaveUpNote')).toHaveLength(1);
      await vi.waitFor(() => { expect($('tourLost').textContent).toContain('a draw counts as a defeat'); });
    };
    await drawn();
    for (const s of rigs.splice(0)) s.unmount();
    document.body.replaceChildren();
    mount();
    $('tourResumeRun').click();
    await drawn();
    m.results.length = 0;
    $('tourContinue').click();
    await startFight();
    m.results[0]?.(result('loss'));
    expect($('tourLost').textContent).toContain('Defeat at Stage 1');
    expect(document.querySelector('.gaveUpNote')).toBeNull();
  });
});

describe('Ladder in a tab left behind', () => {
  async function fight(outcome: 'win' | 'loss', meanwhile?: number): Promise<void> {
    $('tourLadder').click();
    await vi.waitFor(() => { expect(m.results).toHaveLength(1); });
    if (meanwhile !== undefined) recordClimbRung(SEASON, meanwhile);
    m.results[0]?.(result(outcome));
    m.results.length = 0;
  }
  const open = (): void => {
    mount();
    $('tourChallenges').click();
  };

  it('climbs from the rung the other tab reached, not from the one this page remembers', async () => {
    open();
    await fight('win');
    expect(climbRung(SEASON)).toBe(2);
    recordClimbRung(SEASON, 9);
    await fight('win');
    expect(climbRung(SEASON)).toBe(10);
  });

  it('the open card shows the rung the other tab reached', () => {
    open();
    expect($('tourChallengesCard').textContent).toContain('Rung 1 of 20');
    recordClimbRung(SEASON, 9);
    window.dispatchEvent(new StorageEvent('storage', { key: 'tte.climb' }));
    expect($('tourChallengesCard').textContent).toContain('Rung 9 of 20');
  });

  it('keeps a rung the other tab reached while this fight was going on', async () => {
    open();
    await fight('loss', 9);
    expect(climbRung(SEASON)).toBe(8);
    expect($('tourChallengesCard').textContent).toContain('Down a rung.');
  });

  it('still climbs on the page when the browser keeps nothing', async () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    open();
    await fight('win');
    await fight('win');
    expect($('tourChallengesCard').textContent).toContain('Rung 3 of 20');
  });
});
