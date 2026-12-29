// @vitest-environment happy-dom
/**
 * Storage that stops taking writes partway, or throws on reads too: the page keeps the newer game, the earlier stored one
 * is left alone, and nothing is claimed as saved.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';
import { survivalStep, type SurvivalCtx } from './arcade-survival';
import { newBoardRun } from './board-run';
import { BoardKeeper, openBoardRun } from './board-save';
import { tourScreen } from './tour';
import { serializeRun, startRun } from './tour-model';
import { TOUR_NOTE_ID, TOUR_NOT_SAVED } from './tour-save-note';
import { TOUR_KEY, type TourStorage } from './tour-store';

const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');
/** A good run saved earlier, five stages in. */
const EARLIER = serializeRun({ ...startRun([A, B, C], 7), stage: 4 });

/** One page's storage over `data`; while `full`, writes are refused. A second call is a reload of the page. */
function page(data: Map<string, string>): TourStorage & { full: boolean } {
  const s = {
    full: false,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (s.full) throw new DOMException('full', 'QuotaExceededError');
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  };
  return s;
}

const mounted: { unmount: () => void }[] = [];
beforeEach(() => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
const leave = (): void => {
  for (const s of mounted.splice(0)) s.unmount();
  document.body.replaceChildren();
};
afterEach(() => {
  leave();
  vi.restoreAllMocks();
});

function open(storage: TourStorage | undefined): void {
  leave();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true }, navigate: vi.fn(), storage, randomSeed: () => 99 });
  screen.mount(host);
  mounted.push(screen);
}

const note = (): string | undefined => document.getElementById(TOUR_NOTE_ID)?.textContent ?? undefined;
const text = (): string => document.body.textContent;
const startTour = (): void => {
  for (const [i, hero] of [C, B, A].entries()) (document.getElementById(`arcadeHero${String(i + 1)}`) as HTMLSelectElement).value = hero;
  document.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
};

describe('World Tour when storage fails', () => {
  it('stops taking writes: the page keeps the new run and says it is not saved, and the earlier one is still stored', () => {
    const data = new Map([[TOUR_KEY, EARLIER]]);
    const first = page(data);
    open(first);
    first.full = true;
    document.getElementById('tourNew')?.click();
    startTour();
    expect(text()).toContain('Stage 1 of 9');
    expect(note()).toBe(TOUR_NOT_SAVED);

    open(first); // to the main menu and back
    expect(text()).toContain('stage 1 of 9');
    expect(note()).toBe(TOUR_NOT_SAVED);
    expect(data.get(TOUR_KEY)).toBe(EARLIER);

    open(page(data)); // a reload
    expect(text()).toContain('stage 5 of 9');
    expect(note()).toBeUndefined();
  });

  it('throws on reads as well as writes: the tour still opens, starts and comes back while the page lasts', () => {
    const broken = (): never => { throw new DOMException('broken', 'UnknownError'); };
    const storage: TourStorage = { getItem: broken, setItem: broken, removeItem: broken };
    open(storage);
    startTour();
    expect(text()).toContain('Stage 1 of 9');
    expect(note()).toBe(TOUR_NOT_SAVED);
    open(storage);
    expect(text()).toContain('stage 1 of 9');
    expect(note()).toBe(TOUR_NOT_SAVED);
  });
});

const PROMISE = 'saved in this browser';
const intro = (): [string, string] => {
  const p = document.querySelector<HTMLElement>('.tourIntro');
  return [p?.textContent ?? '', p?.title ?? ''];
};
const PLAIN = 'Pick three heroes, then fight through nine stages.';

describe('the team picker and its promise to save', () => {
  it('is made when the browser has storage', () => {
    open(page(new Map()));
    for (const t of intro()) expect(t).toContain(PROMISE);
  });

  it('is left out when the browser blocks storage', () => {
    open(undefined);
    expect(intro()).toEqual([PLAIN, PLAIN]);
  });

  it('is left out once a run was refused', () => {
    const storage = page(new Map());
    open(storage);
    storage.full = true;
    startTour();
    open(storage);
    document.getElementById('tourNew')?.click();
    expect(note()).toBe(TOUR_NOT_SAVED);
    expect(intro()).toEqual([PLAIN, PLAIN]);
  });
});

describe('the Board and Survival when storage stops taking writes', () => {
  it('Board: the newer game is the one resumed while the page lasts, and the earlier one after a reload', () => {
    const data = new Map<string, string>();
    const first = page(data);
    new BoardKeeper(() => first).keep(newBoardRun(1));
    first.full = true;
    new BoardKeeper(() => first).keep(newBoardRun(2));
    expect(openBoardRun(3, false, first).seed).toBe(2);
    expect(openBoardRun(3, false, page(data)).seed).toBe(1);
  });

  it('Survival: a longer streak that is refused leaves the earlier best and is called not saved', () => {
    const data = new Map([['tte.survivalBest', '2']]);
    const survivalStore = page(data);
    survivalStore.full = true;
    const ctx: SurvivalCtx = { player: A, stage: undefined, races: ARCADE_RACES, foes: [1], run: { round: 4, wins: 3, over: false } };
    const step = survivalStep({ flags: { seed: 1 }, now: () => 0, survivalStore }, ctx, { outcome: 'lose' } as Parameters<typeof survivalStep>[2]);
    expect(step.note).toBe('Not saved: this browser blocks storage.');
    expect(data.get('tte.survivalBest')).toBe('2');
  });
});
