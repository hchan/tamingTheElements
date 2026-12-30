import { openDB, type DBSchema } from 'idb';
import type { ReplayFile } from '@core/menu-index';
import { answered } from './idb-save-store';
import { notify } from './notices';

const REPLAY_DB = 'tte-replays';
export const MAX_REPLAYS = 5;
export const REPLAY_NOT_SAVED = "That match's replay could not be saved. Your browser's storage may be blocked or full.";

interface StoredReplay {
  readonly savedAt: number;
  readonly replay: ReplayFile;
}

interface ReplayDb extends DBSchema {
  replays: { key: number; value: StoredReplay };
}

export interface ReplayEntry extends StoredReplay {
  readonly id: number;
}

export interface ReplayStore {
  /** Adds a replay and drops the oldest beyond the cap, or more of the oldest when storage is full. */
  add(replay: ReplayFile): Promise<void>;
  /** Newest first. */
  list(): Promise<ReplayEntry[]>;
}

/** What the replay list, the viewer and Training read; a record without it (damaged storage) is left out, not crashed on. */
function isStored(v: unknown): v is StoredReplay {
  const r = v as { savedAt?: unknown; replay?: { header?: unknown; inputs?: unknown } | null } | null | undefined;
  return Number.isFinite(r?.savedAt) && typeof r?.replay?.header === 'object' && r.replay.header !== null && Array.isArray(r.replay.inputs);
}

type Db = ReturnType<typeof openDB<ReplayDb>>;

/**
 * One open connection per database for the whole tab: every battle and Training visit makes a store, and none closed its connection.
 * Keyed by the IndexedDB factory too, so a swapped one (tests) starts clean.
 */
const connections = new WeakMap<IDBFactory, Map<string, Db>>();

function connect(name: string): Db {
  let byName = connections.get(globalThis.indexedDB);
  if (!byName) connections.set(globalThis.indexedDB, (byName = new Map<string, Db>()));
  const open = byName;
  const cached = open.get(name);
  if (cached) return cached;
  const forget = (): void => {
    if (open.get(name) === p) open.delete(name);
  };
  const p: Db = answered(openDB<ReplayDb>(name, 1, {
    upgrade: (d) => {
      d.createObjectStore('replays', { autoIncrement: true });
    },
    // A newer tab wants to upgrade: release our connection and reopen on next use.
    blocking: () => {
      forget();
      void p.then((d) => { d.close(); }, () => undefined);
    },
    terminated: () => { forget(); },
  }));
  open.set(name, p);
  // A failed open must not poison the store for the session: the next call retries.
  p.catch(forget);
  return p;
}

const isQuota = (e: unknown): boolean => (e as { name?: unknown } | null)?.name === 'QuotaExceededError';

/**
 * Drops the oldest, then adds, in one transaction. While storage is full it drops one more each time; a failed attempt is
 * rolled back, so a replay that cannot be saved at all costs none of the old ones.
 */
async function put(d: Awaited<Db>, record: StoredReplay, max: number): Promise<void> {
  for (let extra = 0; ; extra++) {
    const tx = d.transaction('replays', 'readwrite');
    const done = tx.done;
    done.catch(() => undefined); // awaited below; an attempt that fails earlier must not leave it unhandled
    let kept = 0;
    try {
      const keys = await tx.store.getAllKeys();
      const drop = Math.max(0, keys.length + 1 - max) + extra;
      kept = keys.length - drop;
      for (const k of keys.slice(0, drop)) await tx.store.delete(k);
      await tx.store.add(record);
      await done;
      return;
    } catch (e) {
      try {
        tx.abort();
      } catch {
        // already aborted by the failed request or commit
      }
      if (!isQuota(e) || kept <= 0) throw e;
    }
  }
}

/** Local-only IndexedDB store (its own database, so the save database is untouched). Used only when recording is enabled. */
export function createReplayStore(now: () => number, max: number = MAX_REPLAYS, name: string = REPLAY_DB): ReplayStore {
  return {
    async add(replay) {
      try {
        await put(await connect(name), { savedAt: now(), replay }, max);
      } catch (e) {
        notify(REPLAY_NOT_SAVED);
        throw e;
      }
    },
    async list() {
      const d = await connect(name);
      const keys = await d.getAllKeys('replays');
      const out: ReplayEntry[] = [];
      for (const id of keys) {
        const v = await d.get('replays', id);
        if (isStored(v)) out.push({ id, ...v });
      }
      return out.reverse();
    },
  };
}
