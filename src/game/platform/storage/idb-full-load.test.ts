/**
 * A full disk lets the database be read but not written. A load that first has to copy the localStorage save into the
 * database must still hand that save back, not fail every screen.
 */
import 'fake-indexeddb/auto';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { createIdbSaveStore } from './idb-save-store';
import { AHEAD_KEY, SAVE_KEY, createMemoryStorage, type StorageAdapter } from './save-store';

const at = (chapter: number) => ({ ...newEmptyState(), chapter, savedAt: 500 });

let mirror: StorageAdapter;
const store = () => createIdbSaveStore(mirror, () => 1000, { channel: null, notify: () => undefined });

const full = (): never => {
  throw new DOMException('full', 'QuotaExceededError');
};
const fillDisk = (): void => {
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(full);
  vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(full);
};

async function chapter(): Promise<number | string> {
  const r = await store().load();
  return r.ok ? r.value.chapter : r.error.kind;
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  mirror = createMemoryStorage();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('a database that can be read but not written', () => {
  it('still loads and exports the localStorage save when the database holds none', async () => {
    mirror.setItem(SAVE_KEY, JSON.stringify(at(4)));
    fillDisk();
    expect(await chapter()).toBe(4);
    const out = await store().exportJson();
    expect(out.ok && (JSON.parse(out.value) as { chapter: number }).chapter).toBe(4);
  });

  it('still loads a save made while the database was refused, and takes it once there is room', async () => {
    expect((await store().save(at(1))).ok).toBe(true);
    mirror.setItem(SAVE_KEY, JSON.stringify(at(4)));
    mirror.setItem(AHEAD_KEY, 'saved');
    fillDisk();
    expect(await chapter()).toBe(4);
    expect((await store().save(at(5))).ok).toBe(false);
    expect(mirror.getItem(AHEAD_KEY)).toBe('saved');
    vi.restoreAllMocks();
    expect(await chapter()).toBe(4);
    expect(mirror.getItem(AHEAD_KEY)).toBeNull();
  });

  it('reports a write that aborts after the request was made, with no unhandled rejection', async () => {
    const put = Reflect.get(IDBObjectStore.prototype, 'put') as (this: IDBObjectStore, v: unknown, k: number) => IDBRequest<IDBValidKey>;
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (this: IDBObjectStore, value: unknown) {
      const request = put.call(this, value, 99);
      this.transaction.abort();
      return request;
    });
    expect((await store().save(at(5))).ok).toBe(false);
  });
});
