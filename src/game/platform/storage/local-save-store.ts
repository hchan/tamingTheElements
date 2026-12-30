import { migrate, newEmptyState, type SaveV2 } from '@core/menu-index';
import {
  BACKUP_KEY,
  DAMAGED_KEY,
  SAVE_KEY,
  createMemoryStorage,
  errorMessage,
  isRecord,
  type Rebase,
  type Result,
  type SaveStore,
  type StorageAdapter,
} from './save-store';
import { notify } from './notices';
import { repairNotice, repairSave } from './repair-save';

/** globalThis.localStorage, or undefined when reading it throws (blocked storage, private mode). The one copy of this guard. */
export function safeLocalStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

const unstored = createMemoryStorage();

interface Refused {
  readonly text: string;
  /** What storage held when it refused `text`: anything else there now is newer (another tab) and wins. */
  readonly over: string | null;
}

/** Per store, the values it refused to write (quota full, old private mode). */
const refused = new WeakMap<object, Map<string, Refused>>();

function textUnder(store: Pick<Storage, 'getItem'>, key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

/**
 * For device settings: `store`, or page memory when localStorage is blocked or refuses a write, so a choice still holds until
 * the page goes or another tab saves a later one. A refused write still throws.
 */
export function orPageStorage(store: Partial<Pick<Storage, 'getItem' | 'setItem'>> | undefined): Pick<Storage, 'getItem' | 'setItem'> {
  if (!store) return unstored;
  let held = refused.get(store);
  if (!held) refused.set(store, (held = new Map<string, Refused>()));
  const kept = store as Pick<Storage, 'getItem' | 'setItem'>;
  return {
    getItem: (key) => {
      const mine = held.get(key);
      if (mine === undefined) return kept.getItem(key);
      if (mine.over === textUnder(kept, key)) return mine.text;
      held.delete(key);
      return kept.getItem(key);
    },
    setItem: (key, value) => {
      try {
        kept.setItem(key, value);
        held.delete(key);
      } catch (e) {
        held.set(key, { text: value, over: textUnder(kept, key) });
        throw e;
      }
    },
  };
}

/** Parsed JSON under `key`, or undefined when there is no store, no key, getItem throws or the text is not JSON (a stored `null` stays null). */
export function readStoredJson(store: Pick<Storage, 'getItem'> | undefined, key: string): unknown {
  try {
    const raw = store?.getItem(key);
    if (raw === null || raw === undefined) return undefined;
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

/** Browser localStorage as an adapter, or undefined when unavailable (e.g. blocked by privacy settings). */
export function browserStorage(): StorageAdapter | undefined {
  return safeLocalStorage();
}

function parse(text: string): Result<unknown> {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (e) {
    return { ok: false, error: { kind: 'corrupt', message: errorMessage(e) } };
  }
}

function guarded<T>(fn: () => Result<T>): Promise<Result<T>> {
  try {
    return Promise.resolve(fn());
  } catch (e) {
    return Promise.resolve({ ok: false, error: { kind: 'storage', message: errorMessage(e) } });
  }
}

function isLegacy(raw: unknown): boolean {
  return isRecord(raw) && !('schemaVersion' in raw);
}

export function createLocalSaveStore(
  storage: StorageAdapter,
  now: () => number,
  say: (message: string) => void = notify,
): SaveStore {
  const write = (state: SaveV2): SaveV2 => {
    const stamped = { ...state, savedAt: now() };
    storage.setItem(SAVE_KEY, JSON.stringify(stamped));
    return stamped;
  };

  /** Migrate raw JSON text and write v1 back; a legacy (v0) save is first backed up once. */
  const ingest = (text: string, backup: boolean): Result<SaveV2> => {
    const parsed = parse(text);
    if (!parsed.ok) return parsed;
    const m = migrate(parsed.value);
    if (!m.ok) return m;
    if (backup && isLegacy(parsed.value) && storage.getItem(BACKUP_KEY) === null) {
      storage.setItem(BACKUP_KEY, text);
    }
    return { ok: true, value: write(m.value) };
  };

  /** Current stored save migrated in memory (no writes). */
  const peek = (): Result<SaveV2> => {
    const text = storage.getItem(SAVE_KEY);
    if (text === null) return { ok: true, value: newEmptyState() };
    const parsed = parse(text);
    if (!parsed.ok) return parsed;
    return migrate(parsed.value);
  };

  /** There are no backups here, so an invalid stored save is repaired; what loses progress is set aside first. */
  const recover = (text: string, failed: Result<SaveV2>): Result<SaveV2> => {
    const parsed = parse(text);
    const fixed = parsed.ok ? repairSave(parsed.value) : undefined;
    if (!fixed) return failed;
    let value = fixed.save;
    try {
      if (fixed.progressLost) storage.setItem(DAMAGED_KEY, text);
      value = write(fixed.save);
    } catch (e) {
      console.warn('Could not write the repaired save', e); // the stored text stays as it was
    }
    const notice = repairNotice(fixed.reset);
    if (notice) say(notice);
    return { ok: true, value };
  };

  /** `rebase` over the stored save when there is a readable one. No await from read to write, so no other tab gets between. */
  const rebased = (state: SaveV2, rebase: Rebase | undefined): SaveV2 => {
    if (!rebase || storage.getItem(SAVE_KEY) === null) return state;
    const stored = peek();
    return stored.ok ? rebase(stored.value) : state;
  };

  return {
    load: () =>
      guarded(() => {
        const text = storage.getItem(SAVE_KEY);
        if (text === null) return peek();
        const parsed = parse(text);
        const r = parsed.ok && isLegacy(parsed.value) ? ingest(text, true) : peek();
        return r.ok || r.error.kind !== 'invalid' ? r : recover(text, r);
      }),
    save: (state, rebase) => guarded(() => ({ ok: true, value: write(rebased(state, rebase)) })),
    clear: () => {
      try {
        storage.removeItem(SAVE_KEY);
        storage.removeItem(DAMAGED_KEY);
      } catch {
        // storage unavailable (SecurityError): nothing to clear
      }
      return Promise.resolve();
    },
    exportJson: () =>
      guarded(() => {
        const r = peek();
        return r.ok ? { ok: true, value: JSON.stringify(r.value, null, 2) } : r;
      }),
    importJson: (text) => guarded(() => ingest(text, false)),
  };
}
