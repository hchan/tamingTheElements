/**
 * A database that fails to open with an ordinary error (Chrome's "backing store" UnknownError, a full disk) while
 * localStorage works: the store keeps trying, and the player is told once that progress may not be saved.
 */
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { mountNoticeBanner } from './notice-banner';
import { createSaveStore } from '../platform/storage/create-save-store';
import { onNotice, resetNotices } from '../platform/storage/notices';

let broken = true;

beforeEach(() => {
  broken = true;
  resetNotices();
  const disk = new IDBFactory();
  globalThis.indexedDB = {
    open: (name: string, version?: number) => {
      if (broken) throw new DOMException('Internal error opening backing store.', 'UnknownError');
      return disk.open(name, version);
    },
  } as unknown as IDBFactory;
});
afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  globalThis.indexedDB = new IDBFactory();
});

it('says once that progress may not be saved, however often the open fails', async () => {
  const heard: string[] = [];
  onNotice((m, withdrawn) => { if (!withdrawn) heard.push(m); });
  const store = createSaveStore(() => 1);
  expect((await store.load()).ok).toBe(false);
  expect((await store.save(newEmptyState())).ok).toBe(false);
  expect((await store.load()).ok).toBe(false);
  expect(heard).toHaveLength(1);
  expect(heard[0]).toContain('may not be saved');
});

it('takes the notice back once the database opens', async () => {
  const off = mountNoticeBanner();
  const banner = document.getElementById('storeNotice');
  const store = createSaveStore(() => 1);
  await store.load();
  expect(banner?.hidden).toBe(false);
  expect(banner?.textContent).toContain('may not be saved');
  broken = false;
  expect((await store.load()).ok).toBe(true);
  expect(banner?.hidden).toBe(true);
  off();
});
