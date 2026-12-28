import { createIdbSaveStore, idbAvailable } from './idb-save-store';
import { browserStorage, createLocalSaveStore } from './local-save-store';
import { notify } from './notices';
import { createMemoryStorage, type Result, type SaveStore, type StorageAdapter } from './save-store';

export const SAVE_IN_MEMORY_ONLY = 'Not saved: this browser blocks storage, so your progress is lost when you leave this page.';

/** A store that only lasts as long as the page: writes succeed, so play goes on, and each one says it was not kept. */
function sessionOnly(store: SaveStore): SaveStore {
  const warn = <T>(r: Result<T>): Result<T> => {
    if (r.ok) notify(SAVE_IN_MEMORY_ONLY);
    return r;
  };
  return {
    ...store,
    save: (state, rebase) => store.save(state, rebase).then(warn),
    importJson: (text) => store.importJson(text).then(warn),
  };
}

/**
 * The tab's one IndexedDB store. Every screen asks for a store when it opens, and a store holds a BroadcastChannel and a database
 * connection that nothing closes, so a new one per call piled up for as long as the page stayed open.
 * Keyed by what it was built on, so swapped browser storage (tests) gets its own.
 */
let shared: { readonly idb: IDBFactory; readonly mirror: StorageAdapter | undefined; readonly store: SaveStore } | undefined;
/** With storage blocked: the one in-memory storage of the page, so every screen sees what another saved. */
let memory: StorageAdapter | undefined;
/** The clock of the latest caller. */
let clock: () => number;

/** Best available store: IndexedDB (mirrored to localStorage) when present, else localStorage, else memory. */
export function createSaveStore(now: () => number): SaveStore {
  const ls = browserStorage();
  if (!idbAvailable()) return ls ? createLocalSaveStore(ls, now) : sessionOnly(createLocalSaveStore((memory ??= createMemoryStorage()), now));
  clock = now;
  if (shared?.idb !== globalThis.indexedDB || shared.mirror !== ls) {
    shared = { idb: globalThis.indexedDB, mirror: ls, store: createIdbSaveStore(ls, () => clock()) };
  }
  return shared.store;
}
