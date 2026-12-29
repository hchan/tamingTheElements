import type { SaveError, SaveV2 } from '@core/menu-index';

export const SAVE_KEY = 'Taming the Elements';
export const BACKUP_KEY = 'Taming the Elements.v0.bak';
/** The text of a damaged save whose repair lost progress, set aside before it is overwritten. */
export const DAMAGED_KEY = 'Taming the Elements.damaged.bak';

/** Set when localStorage was changed while the database was refused: it is ahead, and the database takes the change. */
export const AHEAD_KEY = 'Taming the Elements.ahead';

/**
 * Set while the localStorage copy was started from nothing because the database did not answer in time. The database may
 * hold the real save, so an ordinary save onto this copy is not marked ahead.
 */
export const UNTIED_KEY = 'Taming the Elements.untied';

export function markAhead(storage: StorageAdapter, change: 'saved' | 'cleared'): void {
  try {
    // 'cleared' outlasts later saves: the database still has to forget what it holds.
    if (change === 'cleared' || storage.getItem(AHEAD_KEY) === null) storage.setItem(AHEAD_KEY, change);
  } catch {
    // no room for the mark: the save itself is still in localStorage
  }
}

export type StoreError = SaveError | { kind: 'corrupt'; message: string } | { kind: 'storage'; message: string };

/** The stored save itself cannot be read. A newer version's save or blocked storage is not damage: replacing it loses a good save. */
export const isDamaged = (error: StoreError): boolean => error.kind === 'corrupt' || error.kind === 'invalid';

/** Said at start-up, and taken back once the save is replaced. */
export const SAVE_UNREADABLE = 'Your save could not be read. Open Settings to import a save or start a new one; until then your progress is not kept.';

export type Result<T> = { ok: true; value: T } | { ok: false; error: StoreError };

/** The subset of the DOM `Storage` the store needs; `localStorage` satisfies it. */
export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * The same change made to the save as stored at the moment of writing, so another tab's write since the caller's read is
 * kept. Synchronous: it runs inside the write transaction, which closes at the first await.
 */
export type Rebase = (stored: SaveV2) => SaveV2;

export interface SaveStore {
  /** Reads, migrates (backing up raw v0 once) and writes back v1. No save gives a fresh empty state. */
  load(): Promise<Result<SaveV2>>;
  /**
   * Stamps `savedAt` from the injected clock and persists. With `rebase`, what is written is `rebase(stored)` when a
   * readable save is stored and `state` otherwise; the value returned is what was written.
   */
  save(state: SaveV2, rebase?: Rebase): Promise<Result<SaveV2>>;
  clear(): Promise<void>;
  /** The current save as pretty JSON, for download. */
  exportJson(): Promise<Result<string>>;
  /** Parses, migrates and persists a save from JSON text. */
  importJson(text: string): Promise<Result<SaveV2>>;
}

/** True for a plain object (not null, not an array). */
export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** The message of an Error, else the value as a string. */
export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** In-memory adapter for tests and non-browser contexts. */
export function createMemoryStorage(initial: Record<string, string> = {}): StorageAdapter {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}
