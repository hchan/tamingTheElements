// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { newEmptyState } from '@core/menu-index';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSaveStore } from '../platform/storage/create-save-store';
import { SAVE_KEY } from '../platform/storage/save-store';
import { recordTourClear } from './tour-clears';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
});

describe('tour clears reach the IndexedDB save', () => {
  it('persists the count in IndexedDB and keeps it through the next save', async () => {
    const s = createSaveStore(() => 1);
    expect((await s.save(newEmptyState())).ok).toBe(true);
    expect(await recordTourClear()).toBe(1);
    const r = await createSaveStore(() => 2).load();
    expect(r.ok && r.value.tourClears).toBe(1);
    if (!r.ok) throw new Error('load failed');
    expect((await s.save(r.value)).ok).toBe(true);
    const mirror = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as { tourClears?: number };
    expect(mirror.tourClears).toBe(1);
  });
});
