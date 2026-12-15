// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { browserMainMenuDeps } from './main-menu';

const save = (chapter: number): SaveV2 => ({ ...newEmptyState(), chapter });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('main menu reads the IndexedDB save', () => {
  it('loads the newer IndexedDB save when the local-storage mirror write failed', async () => {
    let t = 0;
    const store = createSaveStore(() => ++t);
    expect((await store.save(save(1))).ok).toBe(true);
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect((await store.save(save(2))).ok).toBe(true);
    vi.restoreAllMocks();

    const loaded = await browserMainMenuDeps().load();
    expect(loaded?.chapter).toBe(2);
  });

  it('loads a fresh empty save when none exists', async () => {
    expect((await browserMainMenuDeps().load())?.chapter).toBe(0);
  });
});
