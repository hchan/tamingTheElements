import { createIdbSaveStore, idbAvailable } from './idb-save-store';
import { browserStorage, createLocalSaveStore } from './local-save-store';
import { notify } from './notices';
import { createMemoryStorage, type Result, type SaveStore } from './save-store';

export const SAVE_IN_MEMORY_ONLY = 'Not saved: this browser blocks storage, so your progress is lost when you leave this page.';

/** A store that only lasts as long as the page: writes succeed, so play goes on, and each one says it was not kept. */
function sessionOnly(store: SaveStore): SaveStore {
  const warn = <T>(r: Result<T>): Result<T> => {
    if (r.ok) notify(SAVE_IN_MEMORY_ONLY);
    return r;
  };
  return {
    ...store,
    save: (state) => store.save(state).then(warn),
    importJson: (text) => store.importJson(text).then(warn),
  };
}

/** Best available store: IndexedDB (mirrored to localStorage) when present, else localStorage, else memory. */
export function createSaveStore(now: () => number): SaveStore {
  const ls = browserStorage();
  if (idbAvailable()) return createIdbSaveStore(ls, now);
  return ls ? createLocalSaveStore(ls, now) : sessionOnly(createLocalSaveStore(createMemoryStorage(), now));
}
