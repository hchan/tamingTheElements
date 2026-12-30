import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplayFile } from '@core/index';
import { getRecordSetting, setRecordSetting } from '../record-setting';
import { OPEN_WAIT_MS } from './idb-save-store';
import { onNotice, resetNotices } from './notices';
import { createReplayStore, MAX_REPLAYS, REPLAY_NOT_SAVED } from './replay-store';

const fake = (n: number): ReplayFile => ({ header: { tickCount: n } as ReplayFile['header'], inputs: [[], []], hashes: [], finalHash: n });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('replay store', () => {
  it('keeps only the newest MAX_REPLAYS by default, newest first', async () => {
    const store = createReplayStore(() => 1);
    const total = MAX_REPLAYS + 2;
    for (let i = 1; i <= total; i++) await store.add(fake(i));
    const kept = (await store.list()).map((e) => e.replay.finalHash);
    expect(kept).toHaveLength(MAX_REPLAYS);
    expect(kept).toEqual(Array.from({ length: MAX_REPLAYS }, (_, k) => total - k));
  });

  it('leaves malformed records out of the list', async () => {
    const store = createReplayStore(() => 1, 20, 'rs-bad');
    await store.add(fake(1));
    const raw = await openDB('rs-bad', 1);
    const bad: unknown[] = [
      { foo: 1 }, 'junk', { savedAt: 2, replay: null }, { savedAt: 3, replay: {} },
      { savedAt: Number.NaN, replay: fake(9) }, { savedAt: 4, replay: { header: {}, inputs: null } },
    ];
    for (const v of bad) await raw.add('replays', v);
    raw.close();
    await store.add(fake(2));
    expect((await store.list()).map((e) => e.replay.finalHash)).toEqual([2, 1]);
  });

  it('recovers after a failed open instead of caching the rejection', async () => {
    const blocker = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('rs-x', 2);
      r.onsuccess = () => { resolve(r.result); };
      r.onerror = () => { reject(r.error ?? new Error('open failed')); };
    });
    blocker.close();
    const store = createReplayStore(() => 1, 5, 'rs-x');
    await expect(store.add(fake(1))).rejects.toThrow();
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.deleteDatabase('rs-x');
      r.onsuccess = () => { resolve(); };
      r.onerror = () => { reject(r.error ?? new Error('delete failed')); };
    });
    await store.add(fake(2));
    expect(await store.list()).toHaveLength(1);
  });
});

describe('replay stores over a long session', () => {
  it('share one database connection however many matches and Training visits make a store', async () => {
    const open = vi.spyOn(indexedDB, 'open');
    for (let visit = 1; visit <= 30; visit++) {
      const store = createReplayStore(() => visit);
      await store.add(fake(visit));
      await store.list();
    }
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('release the connection for an upgrade and open again on next use', async () => {
    const store = createReplayStore(() => 1, 5, 'rs-up');
    await store.add(fake(1));
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.deleteDatabase('rs-up');
      r.onsuccess = () => { resolve(); };
      r.onerror = () => { reject(r.error ?? new Error('delete failed')); };
    });
    await store.add(fake(2));
    expect((await createReplayStore(() => 1, 5, 'rs-up').list()).map((e) => e.replay.finalHash)).toEqual([2]);
  });
});

describe('a replay that cannot be saved', () => {
  it('is reported to the player and still rejects', async () => {
    resetNotices();
    const heard: string[] = [];
    const off = onNotice((m) => heard.push(m));
    const add = vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    try {
      await expect(createReplayStore(() => 1).add(fake(1))).rejects.toThrow();
      expect(heard).toEqual([REPLAY_NOT_SAVED]);
    } finally {
      add.mockRestore();
      off();
    }
  });
});

describe('full storage', () => {
  /** A disk with no room: a new record fits only in a transaction that has first dropped one. */
  function full(fitsAfterDrop: boolean): () => void {
    const freed = new WeakSet<IDBTransaction>();
    // eslint-disable-next-line @typescript-eslint/unbound-method -- only ever called with .call
    const realDelete = IDBObjectStore.prototype.delete;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- only ever called with .call
    const realAdd = IDBObjectStore.prototype.add;
    const del = vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(function (this: IDBObjectStore, k) {
      freed.add(this.transaction);
      return realDelete.call(this, k);
    });
    const add = vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (this: IDBObjectStore, v, k) {
      if (!fitsAfterDrop || !freed.has(this.transaction)) throw new DOMException('full', 'QuotaExceededError');
      return realAdd.call(this, v, k);
    });
    return () => {
      del.mockRestore();
      add.mockRestore();
    };
  }
  const hashes = async (name: string): Promise<number[]> => (await createReplayStore(() => 1, 5, name).list()).map((e) => e.replay.finalHash);
  const filled = async (name: string, n: number): Promise<ReturnType<typeof createReplayStore>> => {
    const store = createReplayStore(() => 1, 5, name);
    for (let i = 1; i <= n; i++) await store.add(fake(i));
    return store;
  };

  it.each([
    ['at the cap', 5, [6, 5, 4, 3, 2]],
    ['under the cap', 3, [4, 3, 2]],
  ])('%s: the oldest makes room for the new replay', async (_label, n, kept) => {
    const name = `rs-full-${String(n)}`;
    const store = await filled(name, n);
    const restore = full(true);
    try {
      await store.add(fake(n + 1));
    } finally {
      restore();
    }
    expect(await hashes(name)).toEqual(kept);
  });

  it('loses no old replay when the new one cannot be saved at all', async () => {
    const store = await filled('rs-never', 5);
    const restore = full(false);
    try {
      await expect(store.add(fake(6))).rejects.toThrow();
    } finally {
      restore();
    }
    expect(await hashes('rs-never')).toEqual([5, 4, 3, 2, 1]);
  });
});

describe('record setting', () => {
  it('defaults off and persists', () => {
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(getRecordSetting(s)).toBe(false);
    setRecordSetting(true, s);
    expect(getRecordSetting(s)).toBe(true);
  });
});

describe('an indexedDB.open that never answers', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('is given up on, a late connection is closed, and the next use opens again', async () => {
    let answer: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { answer = resolve; });
    let request: IDBOpenDBRequest | undefined;
    const real = indexedDB.open.bind(indexedDB);
    vi.spyOn(indexedDB, 'open').mockImplementationOnce((name, version) => {
      const req = real(name, version);
      const add = req.addEventListener.bind(req);
      req.addEventListener = ((type: string, listener: (e: Event) => void) => {
        add(type, type === 'success' ? (e: Event) => { void held.then(() => { listener(e); }); } : listener);
      }) as typeof req.addEventListener;
      request = req;
      return req;
    });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const store = createReplayStore(() => 1);
    let failed: unknown;
    void store.add(fake(1)).catch((e: unknown) => { failed = e; });
    await vi.advanceTimersByTimeAsync(OPEN_WAIT_MS);
    await vi.waitFor(() => { expect(failed).toMatchObject({ name: 'TimeoutError' }); });
    if (!request) throw new Error('never opened');
    const close = vi.spyOn(request.result, 'close');
    answer();
    await vi.waitFor(() => { expect(close).toHaveBeenCalled(); });
    vi.useRealTimers();
    await store.add(fake(2));
    expect((await store.list()).map((e) => e.replay.finalHash)).toEqual([2]);
  });
});
