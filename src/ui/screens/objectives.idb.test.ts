// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { newEmptyState } from '@core/menu-index';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { browserDeps } from './objectives';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
});

describe('objectives screen saves to the IndexedDB save', () => {
  it('persists a chapter advance made through its store', async () => {
    expect((await createSaveStore(() => 1).save(newEmptyState())).ok).toBe(true);
    const d = browserDeps();
    const loaded = await d.store.load();
    if (!loaded.ok) throw new Error('load failed');
    expect((await d.store.save({ ...loaded.value, chapter: 2 })).ok).toBe(true);
    const r = await createSaveStore(() => 2).load();
    expect(r.ok && r.value.chapter).toBe(2);
  });
});
