// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSaveStore } from '../platform/storage/create-save-store';
import { resetNotices } from '../platform/storage/notices';
import { mountNoticeBanner } from './notice-banner';
import { createLadderRecorder } from './online-ladder';

/** A ranked result whose write is refused (full disk) is said, not dropped in silence. */

const NOW = Date.parse('2026-12-30T12:00:00Z');
const TOLD = 'Your Online rating could not be saved';
const banner = (): string => document.getElementById('storeNotice')?.textContent ?? '';

let off: () => void = () => undefined;

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  window.localStorage.clear();
  resetNotices();
  off = mountNoticeBanner();
});
afterEach(() => {
  off();
  vi.restoreAllMocks();
});

async function rank(): Promise<unknown> {
  const store = createSaveStore(() => NOW);
  return createLadderRecorder(() => store, () => NOW)({}, 0, 0);
}

describe('the Online rating when the save cannot be written', () => {
  it('says nothing when the result is saved', async () => {
    expect(await rank()).not.toBeNull();
    expect(banner()).not.toContain(TOLD);
  });

  it('says so when the write is refused', async () => {
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(await rank()).toBeNull();
    expect(banner()).toContain(TOLD);
  });

  it('says so when the save cannot be read', async () => {
    vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(() => {
      throw new DOMException('broken', 'UnknownError');
    });
    expect(await rank()).toBeNull();
    expect(banner()).toContain(TOLD);
  });
});
