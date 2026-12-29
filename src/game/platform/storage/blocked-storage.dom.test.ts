/**
 * A browser set to block site data still has `indexedDB`, but refuses to open it: Firefox throws SecurityError at once,
 * Chrome fails the request. Reading `window.localStorage` throws too. The game must keep the session's progress in
 * memory and say so, not fail every load and save.
 */
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { SAVE_IN_MEMORY_ONLY, createSaveStore } from './create-save-store';
import { onNotice, resetNotices } from './notices';
import { SAVE_KEY } from './save-store';

const realStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
let heard: string[] = [];

function blockLocalStorage(): void {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    },
  });
}

/** `open` throws before returning a request. */
function throwingOpen(name: string): void {
  const factory = new IDBFactory();
  factory.open = () => {
    throw new DOMException('The operation is insecure.', name);
  };
  globalThis.indexedDB = factory;
}

/** `open` returns a request that then fails. */
function failingOpen(name: string): void {
  const factory = new IDBFactory();
  factory.open = () => {
    const request = new IDBRequest();
    Object.defineProperty(request, 'error', { value: new DOMException('The user denied permission.', name) });
    request.addEventListener = (type: string, listener: unknown) => {
      if (type === 'error') queueMicrotask(listener as () => void);
    };
    return request as IDBOpenDBRequest;
  };
  globalThis.indexedDB = factory;
}

beforeEach(() => {
  heard = [];
  resetNotices();
  onNotice((m) => heard.push(m));
});
afterEach(() => {
  if (realStorage) Object.defineProperty(globalThis, 'localStorage', realStorage);
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
});

async function playAndSave(chapter: number): Promise<void> {
  const store = createSaveStore(() => 5);
  expect((await store.load()).ok).toBe(true);
  expect((await store.save({ ...newEmptyState(), chapter })).ok).toBe(true);
  const again = await createSaveStore(() => 6).load();
  expect(again.ok && again.value.chapter).toBe(chapter);
}

describe('a browser that blocks site data', () => {
  it.each([
    ['throws from open', throwingOpen, 'SecurityError'],
    ['fails the open request', failingOpen, 'UnknownError'],
  ])('keeps progress for the session and says it is not saved when indexedDB %s', async (_what, block, name) => {
    blockLocalStorage();
    block(name);
    await playAndSave(3);
    expect(heard).toContain(SAVE_IN_MEMORY_ONLY);
    expect((await createSaveStore(() => 7).exportJson()).ok).toBe(true);
  });

  it('saves to localStorage when only indexedDB is refused', async () => {
    throwingOpen('SecurityError');
    await playAndSave(4);
    expect(localStorage.getItem(SAVE_KEY)).toContain('"chapter":4');
    expect(heard).not.toContain(SAVE_IN_MEMORY_ONLY);
  });

  it('does not give up on the database after a passing fault', async () => {
    failingOpen('UnknownError');
    expect((await createSaveStore(() => 1).load()).ok).toBe(false);
  });

  it('never replaces a database a newer version of the game has upgraded', async () => {
    blockLocalStorage();
    failingOpen('VersionError');
    expect((await createSaveStore(() => 1).save(newEmptyState())).ok).toBe(false);
  });
});
