// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { garrisonScreen } from './garrison';

const save = (n: number): SaveV2 => ({
  ...newEmptyState(),
  chapter: 1,
  garrison: ['Fiara', 'Aqua'].slice(0, n).map((characterName, i) => ({ id: `h${String(i)}`, experience: 0, characterName })),
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('garrison screen reads the IndexedDB save', () => {
  it('shows the newer IndexedDB roster when the local-storage mirror write failed', async () => {
    const store = createSaveStore(() => 1);
    expect((await store.save(save(1))).ok).toBe(true);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect((await store.save(save(2))).ok).toBe(true);
    vi.restoreAllMocks();

    const host = document.createElement('div');
    document.body.append(host);
    const screen = garrisonScreen()(null);
    screen.mount(host);
    await vi.waitFor(() => {
      expect(host.querySelectorAll('.garrisonRow').length).toBe(2);
    });
    screen.unmount();
    host.remove();
  });
});
