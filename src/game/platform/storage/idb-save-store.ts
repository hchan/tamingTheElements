import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore } from 'idb';
import { migrate, newEmptyState, type SaveV2 } from '@core/menu-index';
import { createLocalSaveStore } from './local-save-store';
import { notify } from './notices';
import { SAVE_KEY, errorMessage, isRecord, type Result, type SaveStore, type StorageAdapter } from './save-store';

const CHANNEL_NAME = 'tte-save';

/** The slice of BroadcastChannel the store uses, so tests can inject a fake. */
export interface ChannelLike {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (e: { data: unknown }) => void): void;
  close(): void;
}

export interface IdbStoreOptions {
  /** Cross-tab channel; defaults to BroadcastChannel when the browser has it. */
  readonly channel?: ChannelLike | null;
  readonly notify?: (message: string) => void;
}

function defaultChannel(): ChannelLike | null {
  try {
    return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL_NAME);
  } catch {
    return null;
  }
}

export const DB_NAME = 'tte';
const DB_VERSION = 1;
export const SLOT = 'main';
const MAX_BACKUPS = 5;

interface TteDb extends DBSchema {
  saves: { key: string; value: unknown };
  backups: { key: number; value: unknown };
  meta: { key: string; value: unknown };
}

type Db = IDBPDatabase<TteDb>;

/** Upgrade steps, one case per old version; fall through so a fresh DB runs every step. */
function upgrade(db: Db, oldVersion: number): void {
  switch (oldVersion) {
    case 0:
      db.createObjectStore('saves');
      db.createObjectStore('backups', { autoIncrement: true });
      db.createObjectStore('meta');
    // future versions: add `case 1:` etc. below, never edit earlier steps
  }
}

/** True when this context has IndexedDB. */
export function idbAvailable(): boolean {
  try {
    return (globalThis as { indexedDB?: IDBFactory | null }).indexedDB != null;
  } catch {
    return false;
  }
}

let tabSenderId: string | undefined;

/** One sender id per tab (module-level), so every store in this tab recognises its siblings' saves as its own. */
/** Best effort: the mirror is a convenience copy for menus; IndexedDB holds the truth. */
function mirrorSave(mirror: StorageAdapter | undefined, state: SaveV2): void {
  try {
    mirror?.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // quota or privacy mode: ignore
  }
}

const RESTORED = 'Your save could not be read, so the most recent backup was restored. Some recent progress may be missing.';

/** Hand back a good backup; writing it into `saves` and the mirror is best effort (quota or an aborted txn must not lose it). */
async function restoreBackup(
  d: Db,
  backup: SaveV2,
  mirror: StorageAdapter | undefined,
  say: (m: string) => void,
): Promise<Result<SaveV2>> {
  try {
    await d.put('saves', backup, SLOT);
    mirrorSave(mirror, backup); // menus read the mirror, which is usually corrupt too
  } catch (e) {
    console.warn('Could not write the restored backup back to the save store', e);
  }
  say(RESTORED);
  return { ok: true, value: backup };
}

function tabId(now: () => number): string {
  tabSenderId ??= typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(now());
  return tabSenderId;
}

/** Warns when another tab saves (BroadcastChannel also reaches other stores in this same tab; only other tabs are worth a warning). */
function warnOnOtherTabSave(channel: ChannelLike | null | undefined, self: string, say: (text: string) => void): void {
  channel?.addEventListener('message', (e) => {
    const d = e.data as { type?: unknown; from?: unknown } | null;
    if (d?.type === 'saved' && d.from !== self) say('Your save was changed in another tab. Reload this page to avoid overwriting it.');
  });
}

/** Deletes all but the newest MAX_BACKUPS records from the `backups` store of an open transaction. */
async function trimBackups(backups: IDBPObjectStore<TteDb, ['saves', 'backups'], 'backups', 'readwrite'>): Promise<void> {
  let cursor = await backups.openKeyCursor();
  const keys: number[] = [];
  while (cursor) {
    keys.push(cursor.key);
    cursor = await cursor.continue();
  }
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_BACKUPS))) await backups.delete(k);
}

/** Newest backup that still migrates, or undefined. */
async function findNewestGoodBackup(d: Db): Promise<SaveV2 | undefined> {
  let cursor = await d.transaction('backups').store.openCursor(null, 'prev');
  while (cursor) {
    // `migrate` reads anything but an object as an empty save, which would pass for a good one here.
    const m = isRecord(cursor.value) ? migrate(cursor.value) : undefined;
    if (m?.ok) return m.value;
    cursor = await cursor.continue();
  }
  return undefined;
}

/** The live save, or the newest good backup when it cannot be read; undefined when nothing is stored. */
async function readStored(
  d: Db,
  mirror: StorageAdapter | undefined,
  say: (m: string) => void,
): Promise<Result<SaveV2> | undefined> {
  const raw = await d.get('saves', SLOT);
  if (raw === undefined) {
    // No live record. When the mirror has no save either, the backups are the only copy left.
    if (mirror && mirror.getItem(SAVE_KEY) != null) return undefined;
    const lost = await findNewestGoodBackup(d);
    if (!lost) return undefined;
    return restoreBackup(d, lost, mirror, say);
  }
  if (!isRecord(raw)) {
    // Damaged, not empty. The record stays as it is: only the player's next save replaces it.
    const good = await findNewestGoodBackup(d);
    if (!good) return { ok: false, error: { kind: 'corrupt', message: 'the stored save is not a save' } };
    say(RESTORED);
    return { ok: true, value: good };
  }
  const m = migrate(raw);
  if (m.ok || m.error.kind === 'future-version') return m;
  // The stored save is corrupt or fails validation: fall back to the newest good backup and say so.
  const backup = await findNewestGoodBackup(d);
  if (!backup) return m;
  return restoreBackup(d, backup, mirror, say);
}

/**
 * IndexedDB-backed save store. `mirror` (localStorage) is imported from on first run and kept
 * written after every save for legacy compatibility.
 */
export function createIdbSaveStore(
  mirror: StorageAdapter | undefined,
  now: () => number,
  options: IdbStoreOptions = {},
): SaveStore {
  const say = options.notify ?? notify;
  let dbPromise: Promise<Db> | undefined;
  const db = (): Promise<Db> => {
    if (dbPromise) return dbPromise;
    const p = openDB<TteDb>(DB_NAME, DB_VERSION, {
      upgrade: (d, old) => {
        upgrade(d, old);
      },
      // Another tab holds an older connection open while we try to upgrade: tell the player instead of hanging.
      blocked: () => {
        say('The save database is being used by another tab. Close other Taming the Elements tabs to continue.');
      },
      // A newer tab wants to upgrade: release our connection so it is not blocked, and reopen on next use.
      blocking: () => {
        const old = dbPromise;
        dbPromise = undefined;
        void old?.then((d) => { d.close(); }, () => undefined);
      },
      terminated: () => {
        dbPromise = undefined;
      },
    });
    dbPromise = p;
    // A failed open must not poison the store for the session: the next call retries.
    p.catch((e: unknown) => {
      if (dbPromise === p) dbPromise = undefined;
      // The DB was upgraded by a newer tab: this page's code is older than the data, so only a reload helps.
      if (e instanceof Error && e.name === 'VersionError') say('The game was updated in another tab. Reload this page to keep saving.');
    });
    return p;
  };
  const self = tabId(now);
  const channel = options.channel === undefined ? defaultChannel() : options.channel;
  warnOnOtherTabSave(channel, self, say);
  const local = mirror ? createLocalSaveStore(mirror, now) : undefined;

  const guarded = async <T>(fn: () => Promise<Result<T>>): Promise<Result<T>> => {
    try {
      return await fn();
    } catch (e) {
      return { ok: false, error: { kind: 'storage', message: errorMessage(e) } };
    }
  };

  /** Atomic: the new record goes into `backups` (trimmed to the last 5) and `saves` in one transaction. */
  const persist = async (state: SaveV2): Promise<SaveV2> => {
    const stamped = { ...state, savedAt: now() };
    const d = await db();
    const tx = d.transaction(['saves', 'backups'], 'readwrite');
    const backups = tx.objectStore('backups');
    await backups.add(stamped);
    await trimBackups(backups);
    await tx.objectStore('saves').put(stamped, SLOT);
    await tx.done;
    try {
      channel?.postMessage({ type: 'saved', savedAt: stamped.savedAt, from: self });
    } catch {
      // other tabs just will not be warned
    }
    mirrorSave(mirror, stamped);
    return stamped;
  };

  const current = async (): Promise<Result<SaveV2> | undefined> => readStored(await db(), mirror, say);

  /** First run: import whatever localStorage holds (migrating v0, backing it up raw). */
  const importFromMirror = async (): Promise<Result<SaveV2>> => {
    if (!local || mirror?.getItem(SAVE_KEY) == null) return { ok: true, value: newEmptyState() };
    const r = await local.load();
    if (!r.ok) return r;
    return { ok: true, value: await persist(r.value) };
  };

  return {
    load: () =>
      guarded(async () => {
        const cur = await current();
        if (cur) return cur;
        return importFromMirror();
      }),
    save: (state) => guarded(async () => ({ ok: true, value: await persist(state) })),
    clear: async () => {
      try {
        const d = await db();
        const tx = d.transaction(['saves', 'backups'], 'readwrite');
        await Promise.all([tx.objectStore('saves').clear(), tx.objectStore('backups').clear(), tx.done]);
      } catch {
        // nothing to clear if the database is unavailable
      }
      try { mirror?.removeItem(SAVE_KEY); } catch { /* mirror unavailable: nothing to clear */ }
    },
    exportJson: () =>
      guarded(async () => {
        const r = (await current()) ?? (await importFromMirror());
        return r.ok ? { ok: true, value: JSON.stringify(r.value, null, 2) } : r;
      }),
    importJson: (text) =>
      guarded(async () => {
        let raw: unknown;
        try {
          raw = JSON.parse(text);
        } catch (e) {
          return { ok: false, error: { kind: 'corrupt', message: errorMessage(e) } };
        }
        const m = migrate(raw);
        if (!m.ok) return m;
        return { ok: true, value: await persist(m.value) };
      }),
  };
}

let persistRequested = false;

/**
 * Ask the browser for persistent storage (Safari evicts script-writable storage after 7 days).
 * Call after the first capture or level-up, never before progress exists. Asks at most once.
 */
export async function requestPersistence(
  storage: Pick<StorageManager, 'persist' | 'persisted'> | undefined = (
    globalThis as { navigator?: Navigator }
  ).navigator?.storage,
): Promise<boolean> {
  if (!storage || persistRequested) return false;
  persistRequested = true;
  try {
    return (await storage.persisted()) || (await storage.persist());
  } catch {
    return false;
  }
}

/** Test helper: allow `requestPersistence` to run again. */
export function resetPersistenceRequest(): void {
  persistRequested = false;
}
