// @vitest-environment happy-dom
/** A World Tour win whose count the store refused is written on a later visit, once, and only to the game that won it. */
import { newEmptyState } from '@core/menu-index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { SAVE_KEY } from '../platform/storage/save-store';
import { ARCADE_RACES } from './arcade-pick';
import { bonusStageStart, type BonusStageState } from './bonus-stage-model';
import { tourScreen } from './tour';
import { TOUR_STAGES, serializeRun, startRun } from './tour-model';
import { TOUR_NOTE_ID, TOUR_TITLE_NOT_SAVED } from './tour-save-note';
import { TOUR_KEY } from './tour-store';

const h = vi.hoisted(() => ({
  onResult: undefined as undefined | ((r: { outcome: string }) => void),
  onDone: undefined as undefined | ((s: BonusStageState) => void),
}));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: () => Promise.resolve({
    arcadeSetup: { arcadeLaunch: (_p: unknown, _s: unknown, o: { onResult: typeof h.onResult }) => { h.onResult = o.onResult; return {}; } },
    phaserConfig: { createGame: () => ({ destroy: () => undefined, events: { once: (_e: string, f: () => void) => { f(); } } }) },
  }),
}));
vi.mock('./bonus-stage-view', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./bonus-stage-view')>()),
  bonusStageView: (o: { onDone: typeof h.onDone }) => { h.onDone = o.onDone; return { view: document.createElement('div'), stop: () => undefined }; },
}));

const saves = () => createLocalSaveStore(localStorage, () => 0);
const clears = async (): Promise<number | undefined> => {
  const r = await saves().load();
  return r.ok ? r.value.tourClears : undefined;
};
/** Refuses writes of the game save only: the run and small notes still fit. */
function refuseSave(): () => void {
  const real = localStorage.setItem.bind(localStorage);
  const spy = vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
    if (k === SAVE_KEY) throw new DOMException('full', 'QuotaExceededError');
    real(k, v);
  });
  return () => { spy.mockRestore(); };
}

const mounted: { unmount: () => void }[] = [];
const leave = (): void => {
  for (const s of mounted.splice(0)) s.unmount();
  document.body.replaceChildren();
};
function open(): void {
  leave();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage: localStorage, randomSeed: () => 1 });
  screen.mount(host);
  mounted.push(screen);
}
/** Wins the ninth fight of a stored run, through to the victory card. */
async function winTour(): Promise<void> {
  const [a, b, c] = ARCADE_RACES;
  if (!a || !b || !c) throw new Error('need three arcade races');
  localStorage.setItem(TOUR_KEY, serializeRun({ ...startRun([a, b, c], 7), stage: TOUR_STAGES - 1 }));
  const earlier = h.onResult;
  open();
  document.getElementById('tourResumeRun')?.click();
  document.getElementById('tourFight')?.click();
  await vi.waitFor(() => { expect(h.onResult).not.toBe(earlier); });
  h.onResult?.({ outcome: 'win' });
  h.onDone?.(bonusStageStart('ice'));
  document.getElementById('bonusContinue')?.click();
}
const refusedNote = (): Promise<void> => vi.waitFor(() => { expect(document.getElementById(TOUR_NOTE_ID)?.textContent).toBe(TOUR_TITLE_NOT_SAVED); });
const title = (): Promise<void> => vi.waitFor(() => { expect(document.getElementById('tourClearTitle')).not.toBeNull(); });

beforeEach(async () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
  await saves().save({ ...newEmptyState(), createdTime: 100 });
});
afterEach(() => {
  leave();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('a refused World Tour clear', () => {
  it('is written on the next visit once storage takes it, and only once', async () => {
    const restore = refuseSave();
    await winTour();
    await refusedNote();
    restore();
    open(); // a reload: the won run reopens its victory card
    await title();
    expect(await clears()).toBe(1);
    open();
    await title();
    expect(await clears()).toBe(1);
  });

  it('stays owed while storage keeps refusing', async () => {
    const restore = refuseSave();
    await winTour();
    await refusedNote();
    open();
    await refusedNote();
    restore();
    open();
    await title();
    expect(await clears()).toBe(1);
  });

  it('is kept along with a second win that is refused too', async () => {
    const restore = refuseSave();
    await winTour();
    await refusedNote();
    await winTour();
    await refusedNote();
    restore();
    open();
    await title();
    expect(await clears()).toBe(2);
  });

  it('is kept when another tab added a clear of its own meanwhile', async () => {
    const restore = refuseSave();
    await winTour();
    await refusedNote();
    restore();
    await saves().save({ ...newEmptyState(), createdTime: 100, tourClears: 1 });
    open();
    await vi.waitFor(async () => { expect(await clears()).toBe(2); });
  });

  it('is never added to another game', async () => {
    const restore = refuseSave();
    await winTour();
    await refusedNote();
    restore();
    await saves().save({ ...newEmptyState(), createdTime: 200 });
    open();
    await vi.waitFor(() => { expect(localStorage.getItem('tte.pendingTourClear')).toBeNull(); });
    expect(await clears()).toBe(0);
  });
});
