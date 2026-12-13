import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import v0Fixture from '@fixtures/legacy/saves/v0-ch3.json';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/index';
import { DB_NAME, createIdbSaveStore, idbAvailable, requestPersistence, resetPersistenceRequest } from './idb-save-store';
import { onNotice, resetNotices } from './notices';
import { SAVE_KEY, createMemoryStorage } from './save-store';

beforeEach(() => {
  // a fresh factory per test; open connections from earlier tests would block deleteDatabase
  globalThis.indexedDB = new IDBFactory();
  resetPersistenceRequest();
});

describe('idb save store', () => {
  it('retries the open after a failed open instead of caching the rejection', async () => {
    const raw = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 2);
      req.onsuccess = () => { resolve(req.result); };
      req.onerror = () => { reject(req.error ?? new Error('open failed')); };
    });
    raw.close();
    const s = createIdbSaveStore(undefined, () => 1, { notify: () => undefined, channel: null });
    expect((await s.load()).ok).toBe(false);
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => { resolve(); };
      req.onerror = () => { reject(req.error ?? new Error('delete failed')); };
    });
    const r = await s.load();
    expect(r.ok && r.value.chapter).toBe(0);
  });

  it('releases its connection when a newer tab upgrades (blocking handler)', async () => {
    const say = vi.fn();
    const s = createIdbSaveStore(undefined, () => 1, { notify: say, channel: null });
    expect((await s.load()).ok).toBe(true);
    const upgraded = await Promise.race([
      openDB(DB_NAME, 2, { upgrade() { /* newer tab */ } }).then((d) => { d.close(); return true; }),
      new Promise<boolean>((resolve) => setTimeout(() => { resolve(false); }, 500)),
    ]);
    expect(upgraded).toBe(true);
    // pinned: the store reopens at its own (now older) version, which fails with a VersionError; the player is told to reload
    expect((await s.load()).ok).toBe(false);
    expect(say).toHaveBeenCalledWith(expect.stringMatching(/Reload this page/));
  });

  it('empty when nothing saved', async () => {
    const r = await createIdbSaveStore(createMemoryStorage(), () => 1).load();
    expect(r.ok && r.value.schemaVersion).toBe(2);
  });

  it('imports legacy localStorage once and keeps the mirror', async () => {
    const mem = createMemoryStorage({ [SAVE_KEY]: JSON.stringify(v0Fixture) });
    const s = createIdbSaveStore(mem, () => 7);
    const r = await s.load();
    expect(r.ok && r.value.savedAt).toBe(7);
    expect(r.ok && r.value.chapter).toBe(3);
    mem.setItem(SAVE_KEY, '{"bogus":1}');
    const again = await s.load();
    expect(again.ok && again.value.chapter).toBe(3);
  });

  it('clear resolves and swallows a throwing mirror removeItem', async () => {
    const throwing = {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
    };
    const s = createIdbSaveStore(throwing, () => 1);
    await expect(s.clear()).resolves.toBeUndefined();
  });

  it('save writes the mirror and keeps only 5 backups', async () => {
    const mem = createMemoryStorage();
    const s = createIdbSaveStore(mem, () => 2);
    for (let i = 0; i < 8; i++) await s.save({ ...newEmptyState(), chapter: i });
    const stored = JSON.parse(mem.getItem(SAVE_KEY) ?? '') as { chapter: number };
    expect(stored.chapter).toBe(7);
    const d = await openDB(DB_NAME);
    expect(await d.count('backups')).toBe(5);
    expect(await d.get('saves', 'main')).toMatchObject({ chapter: 7 });
    d.close();
  });

  it('export/import round trips and clear empties', async () => {
    const mem = createMemoryStorage();
    const s = createIdbSaveStore(mem, () => 3);
    await s.save({ ...newEmptyState(), chapter: 4 });
    const text = await s.exportJson();
    await s.clear();
    expect(mem.getItem(SAVE_KEY)).toBeNull();
    const cleared = await s.load();
    expect(cleared.ok && cleared.value.chapter).toBe(0);
    expect((await s.importJson(text.ok ? text.value : '')).ok).toBe(true);
    const r = await s.load();
    expect(r.ok && r.value.chapter).toBe(4);
    expect((await s.importJson('nope')).ok).toBe(false);
  });
});

describe('requestPersistence', () => {
  it('asks once', async () => {
    const persist = vi.fn(() => Promise.resolve(true));
    const st = { persist, persisted: () => Promise.resolve(false) };
    expect(await requestPersistence(st)).toBe(true);
    expect(await requestPersistence(st)).toBe(false);
    expect(persist).toHaveBeenCalledTimes(1);
  });
});

describe('idbAvailable', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, 'indexedDB', original);
    else delete (globalThis as Record<string, unknown>).indexedDB;
  });

  it('is available when indexedDB is present', () => {
    Object.defineProperty(globalThis, 'indexedDB', { value: new IDBFactory(), configurable: true, writable: true });
    expect(idbAvailable()).toBe(true);
  });

  it('is unavailable when indexedDB is null', () => {
    Object.defineProperty(globalThis, 'indexedDB', { value: null, configurable: true, writable: true });
    expect(idbAvailable()).toBe(false);
  });

  it('is unavailable when indexedDB is undefined', () => {
    Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true, writable: true });
    expect(idbAvailable()).toBe(false);
  });

  it('is unavailable when accessing indexedDB throws', () => {
    Object.defineProperty(globalThis, 'indexedDB', {
      get: () => {
        throw new Error('SecurityError');
      },
      configurable: true,
    });
    expect(idbAvailable()).toBe(false);
  });
});

describe('same-tab save warning', () => {
  it('does not warn about another tab when a second store in this tab saves', async () => {
    resetNotices();
    const seen: string[] = [];
    const off = onNotice((m) => seen.push(m));
    createIdbSaveStore(undefined, () => 1);
    const b = createIdbSaveStore(undefined, () => 2);
    await b.save(newEmptyState());
    await new Promise<void>((resolve) => { setTimeout(resolve, 20); });
    off();
    expect(seen.some((m) => m.includes('another tab'))).toBe(false);
  });
});
