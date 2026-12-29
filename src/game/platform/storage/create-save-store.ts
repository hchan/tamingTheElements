import { createIdbSaveStore, idbAvailable } from './idb-save-store';
import { browserStorage, createLocalSaveStore } from './local-save-store';
import { notify } from './notices';
import { createMemoryStorage, markAhead, type Result, type SaveStore, type StorageAdapter } from './save-store';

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

/** localStorage standing in for the database: each change is marked, so the database takes it when it opens again. */
function standIn(ls: StorageAdapter, now: () => number): SaveStore {
  const store = createLocalSaveStore(ls, now);
  const marked = <T>(r: Result<T>): Result<T> => {
    if (r.ok) markAhead(ls, 'saved');
    return r;
  };
  return {
    ...store,
    save: (state, rebase) => store.save(state, rebase).then(marked),
    importJson: (text) => store.importJson(text).then(marked),
    clear: () => {
      markAhead(ls, 'cleared');
      return store.clear();
    },
  };
}

/**
 * A browser that blocks site data keeps `indexedDB` but refuses to open it. Without localStorage either, any such refusal
 * is that; with localStorage, only the errors that mean "not allowed here" are (and an `open` that never answered, which
 * would leave every screen loading), and a passing fault is tried again.
 * Never for `VersionError`: a newer version of the game holds the real save.
 */
function refusedForGood(error: unknown, ls: StorageAdapter | undefined): boolean {
  const name = error instanceof Error ? error.name : '';
  if (ls) return name === 'SecurityError' || name === 'InvalidStateError' || name === 'TimeoutError';
  return name !== 'VersionError';
}

/** The IndexedDB store until the browser refuses its database, then localStorage or memory for the rest of the page. */
function idbOrElse(ls: StorageAdapter | undefined, now: () => number): SaveStore {
  let other: SaveStore | undefined;
  const idb = createIdbSaveStore(ls, now, {
    onOpenError: (e) => {
      if (refusedForGood(e, ls)) other ??= ls ? standIn(ls, now) : inMemory(now);
    },
  });
  const run = async <T>(op: (s: SaveStore) => Promise<Result<T>>): Promise<Result<T>> => {
    if (other) return op(other);
    const r = await op(idb);
    // `other` is set by now when the database was the reason.
    const next = other as SaveStore | undefined;
    return !r.ok && next ? op(next) : r;
  };
  return {
    load: () => run((s) => s.load()),
    save: (state, rebase) => run((s) => s.save(state, rebase)),
    exportJson: () => run((s) => s.exportJson()),
    importJson: (text) => run((s) => s.importJson(text)),
    clear: async () => {
      await (other ?? idb).clear();
      await other?.clear();
    },
  };
}

function inMemory(now: () => number): SaveStore {
  return sessionOnly(createLocalSaveStore((memory ??= createMemoryStorage()), now));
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
  if (!idbAvailable()) return ls ? standIn(ls, now) : inMemory(now);
  clock = now;
  if (shared?.idb !== globalThis.indexedDB || shared.mirror !== ls) {
    shared = { idb: globalThis.indexedDB, mirror: ls, store: idbOrElse(ls, () => clock()) };
  }
  return shared.store;
}
