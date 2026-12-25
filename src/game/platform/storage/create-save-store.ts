import { createIdbSaveStore, idbAvailable } from './idb-save-store';
import { browserStorage, createLocalSaveStore } from './local-save-store';
import { createMemoryStorage, type SaveStore, type StorageAdapter } from './save-store';

/**
 * The tab's one IndexedDB store. Every screen asks for a store when it opens, and a store holds a BroadcastChannel and a database
 * connection that nothing closes, so a new one per call piled up for as long as the page stayed open.
 * Keyed by what it was built on, so swapped browser storage (tests) gets its own.
 */
let shared: { readonly idb: IDBFactory; readonly mirror: StorageAdapter | undefined; readonly store: SaveStore } | undefined;
/** The clock of the latest caller. */
let clock: () => number;

/** Best available store: IndexedDB (mirrored to localStorage) when present, else localStorage, else memory. */
export function createSaveStore(now: () => number): SaveStore {
  const ls = browserStorage();
  if (!idbAvailable()) return createLocalSaveStore(ls ?? createMemoryStorage(), now);
  clock = now;
  if (shared?.idb !== globalThis.indexedDB || shared.mirror !== ls) {
    shared = { idb: globalThis.indexedDB, mirror: ls, store: createIdbSaveStore(ls, () => clock()) };
  }
  return shared.store;
}
