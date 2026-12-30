// @vitest-environment happy-dom
// Two tabs, one storage: World Tour wins, records, medals, Snagged heroes and the Board.
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { climbRung, recordClimbRung } from '../platform/climb-record';
import { dailyBest, recordDailyResult } from '../platform/daily-challenge-record';
import { createIdbSaveStore } from '../platform/storage/idb-save-store';
import { onNotice, resetNotices } from '../platform/storage/notices';
import { createMemoryStorage, type SaveStore } from '../platform/storage/save-store';
import { withUniqueHeroIds } from '../platform/storage/unique-hero-ids';
import { recordSurvivalWins, survivalBest } from '../platform/survival-best';
import { legalMoves } from '../../core';
import { BOARD_KEY, loadBoardRun, playMove, type BoardRun } from './board-run';
import { BOARD_OTHER_TAB, BoardKeeper, openBoardRun } from './board-save';
import { grantReward, savedRewards } from './bonus-stage-store';
import { createRigs, fakeGame, freshSave, WIN, type Rig } from './flow-kit';
import { finishPendingTourClear, recordTourClear } from './tour-clears';

const m = vi.hoisted(() => ({ createGame: vi.fn() }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));

const { AppFlow } = await import('./flow');
const { pendingRig } = createRigs(AppFlow);

beforeAll(async () => {
  await Promise.all([import('@core/lazy-index'), import('../replay/playtest-recorder'), import('../boot/phaser-config')]);
});

/** A first import of the fight chunks can take seconds on a loaded machine. */
const WAIT = { timeout: 60_000 }; // timeout-floor-ok: a poll bound inside a test, not a test timeout
let ticks = 0;
const tab = (): SaveStore => createIdbSaveStore(undefined, () => ++ticks, { notify: () => undefined, channel: null });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  m.createGame.mockReset().mockImplementation(fakeGame);
});
afterEach(() => {
  document.body.replaceChildren();
});

const clears = async (store: SaveStore): Promise<number> => {
  const r = await store.load();
  if (!r.ok) throw new Error(r.error.kind);
  return r.value.tourClears;
};

/** One turn of the event loop, which is what the database steps on. */
const turn = (): Promise<void> =>
  new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      done();
    };
    port2.postMessage(null);
  });

describe('a second tab opening World Tour while the first is still saving a win', () => {
  it.each([false, true])('counts each win once at every point of the save (an earlier win owed: %s)', async (owed) => {
    const counts: number[] = [];
    let overlapped = 0;
    for (let turns = 0; turns < 30; turns++) {
      globalThis.indexedDB = new IDBFactory();
      const [a, b] = [tab(), tab()];
      await a.save(freshSave());
      await clears(b);
      const marks = createMemoryStorage();
      if (owed) await recordTourClear({ ...a, save: () => Promise.reject(new Error('full')) }, marks);
      const state = { saved: false };
      const first = recordTourClear(a, marks).then(() => { state.saved = true; });
      for (let i = 0; i < turns; i++) await turn();
      if (!state.saved) overlapped++;
      await Promise.all([first, finishPendingTourClear(b, marks)]);
      counts.push(await clears(a));
    }
    expect(overlapped).toBeGreaterThan(2);
    expect(new Set(counts)).toEqual(new Set([owed ? 2 : 1]));
  });
});

describe('records and medals written from two tabs', () => {
  it('keeps the better Survival streak and Daily result, and the rung of each season', () => {
    const storage = createMemoryStorage();
    recordSurvivalWins(7, storage);
    recordSurvivalWins(3, storage);
    recordDailyResult('2026-12-30', { won: true, timeSec: 40 }, storage);
    recordDailyResult('2026-12-30', { won: false, timeSec: 90 }, storage);
    recordClimbRung('2026-S4', 6, storage);
    recordClimbRung('2027-S1', 2, storage);
    expect(survivalBest(storage)).toBe(7);
    expect(dailyBest('2026-12-30', storage)).toEqual({ won: true, timeSec: 40 });
    expect([climbRung('2026-S4', storage), climbRung('2027-S1', storage)]).toEqual([6, 2]);
  });

  it('adds up the medals of different Bonus Stages', () => {
    const storage = createMemoryStorage();
    grantReward(storage, 'gold', 'one');
    grantReward(storage, 'silver', 'two');
    grantReward(storage, 'gold', 'three');
    expect(savedRewards(storage)).toEqual({ gold: 2, silver: 1, bronze: 0 });
  });
});

describe('a hero Snagged in each of two tabs', () => {
  it('keeps both in the Garrison, each with its own id', async () => {
    // Wrapped as the app's own store is: both tabs here draw the same seed, so the same new id.
    const [a, b] = [withUniqueHeroIds(tab()), withUniqueHeroIds(tab())];
    await a.save({ ...freshSave(), chapter: 2 });
    const rigs: Rig[] = [await pendingRig({}, { store: a }), await pendingRig({}, { store: b })];
    for (const [i, r] of rigs.entries()) {
      r.screens.loading(null).mount(r.host);
      await vi.waitFor(() => { expect(m.createGame).toHaveBeenCalledTimes(i + 1); }, WAIT);
    }
    for (const call of m.createGame.mock.calls) (call[1] as { onEnd: (end: typeof WIN) => void }).onEnd({ ...WIN, capturedIndices: [0] });
    await vi.waitFor(() => { for (const r of rigs) expect(r.navigate).toHaveBeenCalledWith('victory'); }, WAIT);
    const r = await a.load();
    if (!r.ok) throw new Error(r.error.kind);
    const ids = r.value.garrison.map((g) => g.id);
    expect(ids).toHaveLength(freshSave().garrison.length + 2);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('a Board left behind while another tab plays on', () => {
  const said: string[] = [];
  beforeEach(() => {
    resetNotices();
    said.length = 0;
    onNotice((text) => { said.push(text); });
  });

  const step = (run: BoardRun): void => {
    const move = legalMoves(run.state).find((x) => x.targetId === -1);
    if (!move) throw new Error('no plain step');
    playMove(run, move);
  };

  /** Both tabs open the saved game, then tab B moves twice and the browser tells tab A. */
  const setUp = () => {
    const storage = createMemoryStorage();
    const [a, b] = [new BoardKeeper(() => storage), new BoardKeeper(() => storage)];
    b.keep(openBoardRun(5, false, storage));
    const runA = openBoardRun(5, false, storage);
    a.open(runA);
    const stop = a.watch();
    const runB = openBoardRun(5, false, storage);
    step(runB);
    step(runB);
    b.keep(runB);
    window.dispatchEvent(new StorageEvent('storage', { key: BOARD_KEY }));
    return { storage, a, runA, stop };
  };

  it('warns at once, and writes nothing while nothing is played there', () => {
    const { storage, a, runA, stop } = setUp();
    a.moved(runA);
    expect(said).toContain(BOARD_OTHER_TAB);
    expect(loadBoardRun(storage)?.state.round).toBe(2);
    stop();
  });

  it('writes over the other game after a move made there despite the warning', () => {
    const { storage, a, runA, stop } = setUp();
    step(runA);
    a.moved(runA);
    expect(loadBoardRun(storage)?.state).toMatchObject({ round: 1, turn: 1 });
    stop();
  });
});
