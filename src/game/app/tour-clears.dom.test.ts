// @vitest-environment happy-dom
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Result, SaveStore } from '../platform/storage/save-store';
import { createLocalSaveStore, browserStorage } from '../platform/storage/local-save-store';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { tester } from '../platform/tester/session';
import { ARCADE_RACES } from './arcade-pick';
import { bonusStageStart, type BonusStageState } from './bonus-stage-model';
import { TOUR_KEY } from './tour-store';
import { TOUR_STAGES, serializeRun, startRun } from './tour-model';
import { tourScreen } from './tour';
import { appendTourClearTitle, dropPendingTourClear, finishPendingTourClear, recordTourClear } from './tour-clears';
import { TOUR_NOTE_ID, TOUR_TITLE_NOT_SAVED } from './tour-save-note';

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

function stub(initial: SaveV2, failLoad = false): { store: SaveStore; saved: SaveV2[] } {
  const saved: SaveV2[] = [];
  const bad = { ok: false, error: { kind: 'corrupt', message: 'x' } } as Result<SaveV2>;
  const store: SaveStore = {
    load: () => Promise.resolve(failLoad ? bad : { ok: true, value: saved.at(-1) ?? initial }),
    save: (s) => { saved.push(s); return Promise.resolve({ ok: true, value: s }); },
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true, value: '' }),
    importJson: () => Promise.resolve(bad),
  };
  return { store, saved };
}

describe('recordTourClear', () => {
  it('adds one per call, keeping the rest of the save', async () => {
    const { store, saved } = stub({ ...newEmptyState(), chapter: 3 });
    expect(await recordTourClear(store)).toBe(1);
    expect(await recordTourClear(store)).toBe(2);
    expect(saved.at(-1)).toMatchObject({ tourClears: 2, chapter: 3 });
  });
  it('skips quietly when the save cannot be read', async () => {
    const { store, saved } = stub(newEmptyState(), true);
    expect(await recordTourClear(store)).toBeNull();
    expect(saved).toHaveLength(0);
  });
});

describe('a reload between storing the won run and counting it', () => {
  beforeEach(() => { localStorage.clear(); }); // an unread save above leaves its win owed
  afterEach(() => { localStorage.clear(); document.body.replaceChildren(); });
  /** A store whose page goes away before the load or the save finishes. */
  const dying = (s: SaveStore, at: 'load' | 'save'): SaveStore => ({ ...s, [at]: () => new Promise(() => undefined) });

  it.each(['load', 'save'] as const)('counts the win on the next visit when the page died during the %s', async (at) => {
    const { store, saved } = stub({ ...newEmptyState(), tourClears: 2 });
    void recordTourClear(dying(store, at));
    await Promise.resolve();
    expect(await finishPendingTourClear(store)).toBe(3);
    expect(saved.at(-1)?.tourClears).toBe(3);
    expect(finishPendingTourClear(store)).toBeUndefined();
  });

  it('does not count twice when the save had landed', async () => {
    const { store, saved } = stub({ ...newEmptyState(), tourClears: 2 });
    const lands: SaveStore = { ...store, save: (s) => { void store.save(s); return new Promise(() => undefined); } };
    void recordTourClear(lands);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(await finishPendingTourClear(store)).toBe(3);
    expect(saved).toHaveLength(1);
  });

  it('leaves nothing pending after a finished write', async () => {
    const { store } = stub(newEmptyState());
    await recordTourClear(store);
    expect(finishPendingTourClear(store)).toBeUndefined();
  });

  it('opening the World Tour finishes it and the won card shows the title', async () => {
    const [A, B, C] = ARCADE_RACES;
    if (!A || !B || !C) throw new Error('need three arcade races');
    const { store } = stub(newEmptyState());
    void recordTourClear(dying(store, 'load'));
    const won = serializeRun({ ...startRun([A, B, C], 7), stage: TOUR_STAGES - 1, status: 'won' });
    const data = new Map([[TOUR_KEY, won]]);
    const host = document.createElement('div');
    document.body.append(host);
    const screen = tourScreen({
      flags: { ...DEFAULT_UI_FLAGS },
      navigate: vi.fn(),
      storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
      randomSeed: () => 1,
    });
    screen.mount(host);
    await vi.waitFor(() => { expect(host.querySelector('#tourClearTitle')).not.toBeNull(); });
    screen.unmount();
  });
});

describe('appendTourClearTitle', () => {
  it('resolves and leaves the card unchanged when load or ready rejects', async () => {
    const a = document.createElement('div');
    const b = document.createElement('div');
    await expect(appendTourClearTitle(a, undefined, () => Promise.reject(new Error('boom')))).resolves.toBeUndefined();
    await expect(appendTourClearTitle(b, Promise.reject(new Error('boom')), () => Promise.resolve(3))).resolves.toBeUndefined();
    expect(a.children).toHaveLength(0);
    expect(b.children).toHaveLength(0);
  });

  it('shows the title for the count, after the pending save', async () => {
    const card = document.createElement('div');
    let order = '';
    const ready = Promise.resolve().then(() => { order += 'saved,'; });
    await appendTourClearTitle(card, ready, () => { order += 'load'; return Promise.resolve(3); });
    expect(order).toBe('saved,load');
    expect(card.querySelector('#tourClearTitle')?.textContent).toBe('Tour: Tour Veteran');
  });
  it('adds nothing with no clears or no save', async () => {
    const a = document.createElement('div');
    const b = document.createElement('div');
    await appendTourClearTitle(a, undefined, () => Promise.resolve(0));
    await appendTourClearTitle(b, undefined, () => Promise.resolve(null));
    expect(a.children).toHaveLength(0);
    expect(b.children).toHaveLength(0);
  });
});

describe('World Tour clear through the Bonus Stage', () => {
  afterEach(() => { document.body.replaceChildren(); });
  it('beating the Void (a bonus stage is due) counts the clear once and the won card shows the title', async () => {
    const [A, B, C] = ARCADE_RACES;
    if (!A || !B || !C) throw new Error('need three arcade races');
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
    );
    const data = new Map([[TOUR_KEY, serializeRun({ ...startRun([A, B, C], 7), stage: TOUR_STAGES - 1 })]]);
    const host = document.createElement('div');
    document.body.append(host);
    const screen = tourScreen({
      flags: { ...DEFAULT_UI_FLAGS },
      navigate: vi.fn(),
      storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
      randomSeed: () => 1,
    });
    screen.mount(host);
    document.getElementById('tourResumeRun')?.click();
    document.getElementById('tourFight')?.click();
    await vi.waitFor(() => { expect(typeof h.onResult).toBe('function'); });
    h.onResult?.({ outcome: 'win' });
    h.onDone?.(bonusStageStart('ice'));
    document.getElementById('bonusContinue')?.click();
    const saves = createLocalSaveStore(browserStorage() ?? localStorage, () => 0);
    await vi.waitFor(() => { expect(host.querySelector('#tourClearTitle')).not.toBeNull(); });
    const loaded = await saves.load();
    expect(loaded.ok && loaded.value.tourClears).toBe(1);
    screen.unmount();
  });

  it('says on the victory card when the win could not be added to the save', async () => {
    const [A, B, C] = ARCADE_RACES;
    if (!A || !B || !C) throw new Error('need three arcade races');
    const earlier = h.onResult;
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
    );
    const full = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const data = new Map([[TOUR_KEY, serializeRun({ ...startRun([A, B, C], 7), stage: TOUR_STAGES - 1 })]]);
    const host = document.createElement('div');
    document.body.append(host);
    const screen = tourScreen({
      flags: { ...DEFAULT_UI_FLAGS },
      navigate: vi.fn(),
      storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
      randomSeed: () => 1,
    });
    try {
      screen.mount(host);
      document.getElementById('tourResumeRun')?.click();
      document.getElementById('tourFight')?.click();
      // The mock keeps the last fight's callback, so wait for this fight's own.
      await vi.waitFor(() => { expect(h.onResult).not.toBe(earlier); });
      h.onResult?.({ outcome: 'win' });
      h.onDone?.(bonusStageStart('ice'));
      document.getElementById('bonusContinue')?.click();
      await vi.waitFor(() => { expect(document.getElementById(TOUR_NOTE_ID)?.textContent).toBe(TOUR_TITLE_NOT_SAVED); });
    } finally {
      full.mockRestore();
      screen.unmount();
    }
  });
});

describe('World Tour in tester mode', () => {
  beforeEach(() => { localStorage.clear(); dropPendingTourClear(); }); // an earlier test's refused win is held by the page
  afterEach(() => { tester.disable(); localStorage.clear(); document.body.replaceChildren(); });

  it('counts the win in the throwaway slot, never in the real save', async () => {
    const [A, B, C] = ARCADE_RACES;
    if (!A || !B || !C) throw new Error('need three arcade races');
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
    );
    const real = createLocalSaveStore(browserStorage() ?? localStorage, () => 0);
    await real.save({ ...newEmptyState(), tourClears: 2 });
    tester.enable();
    h.onResult = undefined;
    const data = new Map([[TOUR_KEY, serializeRun({ ...startRun([A, B, C], 7), stage: TOUR_STAGES - 1 })]]);
    const host = document.createElement('div');
    document.body.append(host);
    const screen = tourScreen({
      flags: { ...DEFAULT_UI_FLAGS },
      navigate: vi.fn(),
      storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
      randomSeed: () => 1,
    });
    screen.mount(host);
    document.getElementById('tourResumeRun')?.click();
    document.getElementById('tourFight')?.click();
    await vi.waitFor(() => { expect(h.onResult).toBeDefined(); });
    (h.onResult as unknown as (r: { outcome: string }) => void)({ outcome: 'win' });
    h.onDone?.(bonusStageStart('ice'));
    document.getElementById('bonusContinue')?.click();
    // The title is read from the slot that was counted: 2 + 1 clears.
    await vi.waitFor(() => { expect(host.querySelector('#tourClearTitle')?.textContent).toBe('Tour: Tour Veteran'); });
    const stored = await real.load();
    expect(stored.ok && stored.value.tourClears).toBe(2);
    screen.unmount();
  });
});
