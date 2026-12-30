import { createIdbSaveStore, idbAvailable } from './idb-save-store';
import { browserStorage, createLocalSaveStore } from './local-save-store';
import { notify, withdraw } from './notices';
import {
  AHEAD_KEY,
  SAVE_KEY,
  UNTIED_KEY,
  createMemoryStorage,
  markAhead,
  type Result,
  type SaveStore,
  type StorageAdapter,
} from './save-store';
import { withUniqueHeroIds } from './unique-hero-ids';

export const SAVE_IN_MEMORY_ONLY = 'Not saved: this browser blocks storage, so your progress is lost when you leave this page.';
export const SAVE_NOT_ANSWERING =
  'Your saved game did not load in time, so the game may look empty or older than you left it. Reload the page to try again.';

export const SAVE_NOT_OPENING =
  'Your saved game could not be opened, so your progress may not be saved. Reload the page to try again.';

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
 * localStorage standing in for the database: each change is marked, so the database takes it when it opens again. After a
 * `silent` database and with no copy to build on, what is saved here is not the player's game: only an import or a clear,
 * which they asked for, is marked then.
 */
function standIn(ls: StorageAdapter, now: () => number, silent = false): SaveStore {
  const store = createLocalSaveStore(ls, now);
  let untied = silent && ls.getItem(SAVE_KEY) === null && ls.getItem(AHEAD_KEY) === null;
  const noteUntied = (): void => {
    try {
      ls.setItem(UNTIED_KEY, 'yes');
    } catch {
      // no room for the note: `untied` still holds for this page
    }
  };
  const tie = (): void => {
    untied = false;
    ls.removeItem(UNTIED_KEY);
  };
  if (untied) noteUntied();
  return {
    ...store,
    save: (state, rebase) =>
      store.save(state, rebase).then((r) => {
        if (!r.ok) return r;
        if (untied) noteUntied();
        else if (ls.getItem(UNTIED_KEY) === null) markAhead(ls, 'saved');
        return r;
      }),
    importJson: (text) =>
      store.importJson(text).then((r) => {
        if (!r.ok) return r;
        tie();
        markAhead(ls, 'saved');
        return r;
      }),
    clear: () => {
      tie();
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
  /** A passing fault is said once, and taken back when the database answers. */
  let told: 'no' | 'showing' | 'taken back' = 'no';
  const idb = createIdbSaveStore(ls, now, {
    onOpenError: (e) => {
      if (other) return;
      if (!refusedForGood(e, ls)) {
        // A newer version's database has its own words (`createIdbSaveStore`).
        if (told !== 'no' || (e instanceof Error && e.name === 'VersionError')) return;
        told = 'showing';
        notify(SAVE_NOT_OPENING);
        return;
      }
      const silent = e instanceof Error && e.name === 'TimeoutError';
      if (silent) notify(SAVE_NOT_ANSWERING);
      other = ls ? standIn(ls, now, silent) : inMemory(now);
    },
  });
  const run = async <T>(op: (s: SaveStore) => Promise<Result<T>>): Promise<Result<T>> => {
    if (other) return op(other);
    const r = await op(idb);
    // `other` is set by now when the database was the reason.
    const next = other as SaveStore | undefined;
    if (r.ok && told === 'showing') {
      told = 'taken back';
      withdraw(SAVE_NOT_OPENING);
    }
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
  if (!idbAvailable()) return withUniqueHeroIds(ls ? standIn(ls, now) : inMemory(now));
  clock = now;
  if (shared?.idb !== globalThis.indexedDB || shared.mirror !== ls) {
    shared = { idb: globalThis.indexedDB, mirror: ls, store: withUniqueHeroIds(idbOrElse(ls, () => clock())) };
  }
  return shared.store;
}
