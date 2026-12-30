import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore } from 'idb';
import { migrate, newEmptyState, type SaveV2 } from '@core/menu-index';
import { createLocalSaveStore, readStoredJson } from './local-save-store';
import { notify } from './notices';
import { repairNotice, repairSave, type SaveRepair } from './repair-save';
import {
  AHEAD_KEY,
  DAMAGED_KEY,
  SAVE_KEY,
  UNTIED_KEY,
  errorMessage,
  isRecord,
  markAhead,
  type Rebase,
  type Result,
  type SaveStore,
  type StorageAdapter,
} from './save-store';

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
  /** Told why the database would not open, before the operation that asked for it fails. */
  readonly onOpenError?: (error: unknown) => void;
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
/** Where in `meta` a damaged live record is set aside before a save with less progress replaces it. */
export const DAMAGED_SLOT = 'damaged';
/** In `meta` while the localStorage copy missed the latest write (full): its stamp says nothing if the clock was moved back. */
const BEHIND_SLOT = 'mirror-behind';

interface TteDb extends DBSchema {
  saves: { key: string; value: unknown };
  backups: { key: number; value: unknown };
  meta: { key: string; value: unknown };
}

type Db = IDBPDatabase<TteDb>;
/** The stores one save writes. */
type SaveStores = ['saves', 'backups', 'meta'];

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

/** How long `open` may stay silent before the browser counts as not answering: far beyond a slow device's first open. */
export const OPEN_WAIT_MS = 10_000;

/** `opening`, or a `TimeoutError` after OPEN_WAIT_MS. A connection that arrives later is closed and never used. */
export function answered<T extends { close(): void }>(opening: Promise<T>): Promise<T> {
  let late = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const silent = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      late = true;
      reject(new DOMException('The save database did not answer.', 'TimeoutError'));
    }, OPEN_WAIT_MS);
  });
  void opening.then((d) => { if (late) d.close(); }, () => undefined);
  return Promise.race([opening, silent]).finally(() => { clearTimeout(timer); });
}

/** One sender id per tab (module-level), so every store in this tab recognises its siblings' saves as its own. */
let tabSenderId: string | undefined;

/** The localStorage copy, when it is a save that can be read. */
function readMirror(mirror: StorageAdapter | undefined): SaveV2 | undefined {
  const raw = readStoredJson(mirror, SAVE_KEY);
  // As with backups: `migrate` reads anything but an object as an empty save.
  const m = isRecord(raw) ? migrate(raw) : undefined;
  return m?.ok ? m.value : undefined;
}

/**
 * Best effort: the mirror is a convenience copy for menus; IndexedDB holds the truth. Text that cannot be read may be all
 * that is left of a save, so it is set aside first, and left where it is when that fails.
 */
function mirrorSave(mirror: StorageAdapter | undefined, state: SaveV2): boolean {
  try {
    const old = mirror?.getItem(SAVE_KEY);
    if (old != null && !readMirror(mirror)) mirror?.setItem(DAMAGED_KEY, old);
    mirror?.setItem(SAVE_KEY, JSON.stringify(state));
    mirror?.removeItem(UNTIED_KEY);
    return true;
  } catch {
    return false; // quota or privacy mode
  }
}

/** `mirrorSave`, noting in the database a copy that was left behind. */
async function mirrorOrNote(d: Db, mirror: StorageAdapter | undefined, state: SaveV2): Promise<void> {
  if (!mirrorSave(mirror, state)) await d.put('meta', true, BEHIND_SLOT).catch(() => undefined);
}

const RESTORED = 'Your save could not be read, so the most recent backup was restored. Some recent progress may be missing.';

/**
 * Put `replacement` in the live slot and the mirror. Best effort (quota or an aborted txn must not lose it). A `damaged`
 * record is set aside in `meta` in the same transaction, so its progress is never the only copy that gets overwritten.
 */
async function replaceStored(d: Db, replacement: SaveV2, mirror: StorageAdapter | undefined, damaged?: unknown): Promise<void> {
  try {
    const tx = d.transaction(['saves', 'meta'], 'readwrite');
    tx.done.catch(() => undefined); // an abort is reported by the failing put
    if (damaged !== undefined) await tx.objectStore('meta').put(damaged, DAMAGED_SLOT);
    await tx.objectStore('meta').delete(BEHIND_SLOT);
    await tx.objectStore('saves').put(replacement, SLOT);
    await tx.done;
    await mirrorOrNote(d, mirror, replacement); // menus read the mirror, which is usually corrupt too
  } catch (e) {
    console.warn('Could not write the recovered save back to the save store', e);
  }
}

/** Hand back a good backup in place of the live record. */
async function restoreBackup(
  d: Db,
  backup: SaveV2,
  mirror: StorageAdapter | undefined,
  say: (m: string) => void,
  damaged?: unknown,
): Promise<Result<SaveV2>> {
  await replaceStored(d, backup, mirror, damaged);
  say(RESTORED);
  return { ok: true, value: backup };
}

/** Hand back the live record with its damaged values put back. */
async function useRepaired(
  d: Db,
  repaired: SaveRepair,
  mirror: StorageAdapter | undefined,
  say: (m: string) => void,
  damaged: unknown,
): Promise<Result<SaveV2>> {
  await replaceStored(d, repaired.save, mirror, repaired.progressLost ? damaged : undefined);
  const notice = repairNotice(repaired.reset);
  if (notice) say(notice);
  return { ok: true, value: repaired.save };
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
async function trimBackups(backups: IDBPObjectStore<TteDb, SaveStores, 'backups', 'readwrite'>): Promise<void> {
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

/** A copy begun from nothing (`UNTIED_KEY`) is not the player's game, however new it is. */
const tied = (mirror: StorageAdapter | undefined): boolean => mirror?.getItem(UNTIED_KEY) == null;

/** A newer version of the game wrote the localStorage copy: not this page's to replace. */
function fromNewerVersion(mirror: StorageAdapter | undefined): boolean {
  const raw = readStoredJson(mirror, SAVE_KEY);
  const m = isRecord(raw) ? migrate(raw) : undefined;
  return m?.ok === false && m.error.kind === 'future-version';
}

/**
 * What stands in for a record that cannot be read: the newest good backup, or the localStorage copy when that is strictly
 * newer. With no backup, a copy saved before `since` does not count. A copy left behind loses to a backup or a repair.
 */
async function findNewestGoodCopy(d: Db, mirror: StorageAdapter | undefined, since = 0): Promise<SaveV2 | undefined> {
  const backup = await findNewestGoodBackup(d);
  const copy = readMirror(mirror);
  if (!copy) return backup;
  if ((backup || since > 0) && (await d.get('meta', BEHIND_SLOT))) return backup;
  if (backup) return copy.savedAt > backup.savedAt && tied(mirror) ? copy : backup;
  return copy.savedAt >= since ? copy : undefined;
}

/** Clears the localStorage copy; with `owed`, the database could not be cleared and still has to be. */
function forgetMirror(mirror: StorageAdapter | undefined, owed: boolean): void {
  try {
    mirror?.removeItem(SAVE_KEY);
    mirror?.removeItem(DAMAGED_KEY);
    mirror?.removeItem(AHEAD_KEY);
    mirror?.removeItem(UNTIED_KEY);
    if (owed && mirror) markAhead(mirror, 'cleared');
  } catch {
    // mirror unavailable: nothing to clear
  }
}

/**
 * The database takes what was saved or cleared while it was refused, whatever the clocks of the two say. The record of a
 * newer version of the game is left alone.
 */
async function takeMirrorChange(d: Db, mirror: StorageAdapter | undefined): Promise<void> {
  const change = mirror?.getItem(AHEAD_KEY);
  if (change == null) return;
  const copy = readMirror(mirror);
  if (change !== 'cleared' && !copy) return;
  const tx = d.transaction(['saves', 'backups', 'meta'], 'readwrite');
  tx.done.catch(() => undefined); // an abort is reported by the failing request
  const saves = tx.objectStore('saves');
  const backups = tx.objectStore('backups');
  const meta = tx.objectStore('meta');
  const old = await saves.get(SLOT);
  const read = isRecord(old) ? migrate(old) : undefined;
  if (read && !read.ok && read.error.kind === 'future-version') return tx.done;
  if (change === 'cleared') await Promise.all([saves.clear(), backups.clear(), meta.clear()]);
  else if (old !== undefined && !read?.ok) await meta.put(old, DAMAGED_SLOT);
  if (copy) {
    await backups.add(copy);
    await trimBackups(backups);
    await saves.put(copy, SLOT);
    await meta.delete(BEHIND_SLOT);
  }
  await tx.done;
  mirror?.removeItem(AHEAD_KEY);
}

/**
 * The live save. When it cannot be read: itself with damaged settings reset, else the newest good backup or localStorage
 * copy, else itself with the damaged progress dropped. Undefined when nothing is stored.
 */
async function readStored(
  d: Db,
  mirror: StorageAdapter | undefined,
  say: (m: string) => void,
): Promise<Result<SaveV2> | undefined> {
  const raw = await d.get('saves', SLOT);
  if (raw === undefined) {
    // No live record: the start-up takes the localStorage copy, unless a backup holds more of the player's game.
    const lost = await findNewestGoodBackup(d);
    const copy = readMirror(mirror);
    // A copy as new as the backup is the same save: taking it says nothing about a restore.
    const current = lost && copy && copy.savedAt >= lost.savedAt && tied(mirror) && !(await d.get('meta', BEHIND_SLOT));
    if (!lost || current || fromNewerVersion(mirror)) return undefined;
    return restoreBackup(d, lost, mirror, say);
  }
  if (!isRecord(raw)) {
    // Damaged, not empty. The record stays as it is: only the player's next save replaces it.
    const good = await findNewestGoodCopy(d, mirror);
    if (!good) return { ok: false, error: { kind: 'corrupt', message: 'the stored save is not a save' } };
    say(RESTORED);
    return { ok: true, value: good };
  }
  const m = migrate(raw);
  if (m.ok || m.error.kind === 'future-version') return m;
  const repaired = repairSave(raw);
  if (repaired && !repaired.progressLost) return useRepaired(d, repaired, mirror, say, raw);
  // Progress is damaged: a good backup or copy beats a partly emptied save.
  const backup = await findNewestGoodCopy(d, mirror, repaired?.save.savedAt);
  if (backup) return restoreBackup(d, backup, mirror, say, raw);
  return repaired ? useRepaired(d, repaired, mirror, say, raw) : m;
}

/** `readStored`, after the database has taken a change made while it was refused. */
async function readLive(d: Db, mirror: StorageAdapter | undefined, say: (m: string) => void): Promise<Result<SaveV2> | undefined> {
  try {
    await takeMirrorChange(d, mirror);
  } catch (e) {
    // No room for that change: the copy that holds it is still the save.
    const copy = readMirror(mirror);
    if (!copy) throw e;
    return { ok: true, value: copy };
  }
  return readStored(d, mirror, say);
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
    // Inside a promise: a browser that blocks site data may throw from `open` itself.
    const p = answered(new Promise<Db>((resolve) => {
      resolve(openDB<TteDb>(DB_NAME, DB_VERSION, {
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
      }));
    }));
    dbPromise = p;
    // A failed open must not poison the store for the session: the next call retries.
    p.catch((e: unknown) => {
      if (dbPromise === p) dbPromise = undefined;
      options.onOpenError?.(e);
      // The DB was upgraded by a newer tab: this page's code is older than the data, so only a reload helps.
      if (e instanceof Error && e.name === 'VersionError') say('The game was updated in another tab. Reload this page to keep saving.');
    });
    return p;
  };
  /** The database, first brought up to date with a change made while it was refused. */
  const upToDate = async (): Promise<Db> => {
    const d = await db();
    await takeMirrorChange(d, mirror);
    return d;
  };
  const self = tabId(now);
  const channel = options.channel === undefined ? defaultChannel() : options.channel;
  warnOnOtherTabSave(channel, self, say);
  const local = mirror ? createLocalSaveStore(mirror, now, say) : undefined;

  const guarded = async <T>(fn: () => Promise<Result<T>>): Promise<Result<T>> => {
    try {
      return await fn();
    } catch (e) {
      return { ok: false, error: { kind: 'storage', message: errorMessage(e) } };
    }
  };

  /** Atomic: the new record goes into `backups` (trimmed to the last 5) and `saves` in one transaction. */
  const persist = async (state: SaveV2, rebase?: Rebase): Promise<SaveV2> => {
    const d = await upToDate();
    const tx = d.transaction(['saves', 'backups', 'meta'], 'readwrite');
    tx.done.catch(() => undefined); // as above
    // A record nothing can read (Start a new save, or an import) is set aside: it is never the only copy that is lost.
    const old = await tx.objectStore('saves').get(SLOT);
    const readable = isRecord(old) ? migrate(old) : undefined;
    if (old !== undefined && !readable?.ok) await tx.objectStore('meta').put(old, DAMAGED_SLOT);
    const stamped = { ...(rebase && readable?.ok ? rebase(readable.value) : state), savedAt: now() };
    const backups = tx.objectStore('backups');
    await backups.add(stamped);
    await trimBackups(backups);
    await tx.objectStore('saves').put(stamped, SLOT);
    await tx.objectStore('meta').delete(BEHIND_SLOT);
    await tx.done;
    try {
      channel?.postMessage({ type: 'saved', savedAt: stamped.savedAt, from: self });
    } catch {
      // other tabs just will not be warned
    }
    await mirrorOrNote(d, mirror, stamped);
    return stamped;
  };

  const current = async (): Promise<Result<SaveV2> | undefined> => readLive(await db(), mirror, say);

  /** First run: import whatever localStorage holds (migrating v0, backing it up raw). */
  const importFromMirror = async (): Promise<Result<SaveV2>> => {
    if (!local || mirror?.getItem(SAVE_KEY) == null) return { ok: true, value: newEmptyState() };
    const r = await local.load();
    if (!r.ok) return r;
    // A database that cannot take it (full) must not hide it: the next save tries again, and says when it fails.
    return { ok: true, value: await persist(r.value).catch(() => r.value) };
  };

  return {
    load: () =>
      guarded(async () => {
        const cur = await current();
        if (cur) return cur;
        return importFromMirror();
      }),
    save: (state, rebase) => guarded(async () => ({ ok: true, value: await persist(state, rebase) })),
    clear: async () => {
      /** What the database still has to be told, when it could not be cleared now. */
      let owed = false;
      try {
        const d = await db();
        const tx = d.transaction(['saves', 'backups', 'meta'], 'readwrite');
        const stores = [tx.objectStore('saves'), tx.objectStore('backups'), tx.objectStore('meta')];
        await Promise.all([...stores.map((s) => s.clear()), tx.done]);
      } catch (e) {
        // A newer version's database is not this page's to forget.
        owed = !(e instanceof Error && e.name === 'VersionError');
      }
      forgetMirror(mirror, owed);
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
