import { openDB, type DBSchema } from 'idb';
import type { ReplayFile } from '@core/menu-index';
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
  /** Adds a replay and drops the oldest beyond the cap. */
  add(replay: ReplayFile): Promise<void>;
  /** Newest first. */
  list(): Promise<ReplayEntry[]>;
}

/** Local-only IndexedDB store (its own database, so the save database is untouched). Used only when recording is enabled. */
export function createReplayStore(now: () => number, max: number = MAX_REPLAYS, name: string = REPLAY_DB): ReplayStore {
  let dbPromise: ReturnType<typeof openDB<ReplayDb>> | undefined;
  const db = (): ReturnType<typeof openDB<ReplayDb>> => {
    if (dbPromise) return dbPromise;
    const p = openDB<ReplayDb>(name, 1, {
      upgrade: (d) => {
        d.createObjectStore('replays', { autoIncrement: true });
      },
      // A newer tab wants to upgrade: release our connection and reopen on next use.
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
    p.catch(() => {
      if (dbPromise === p) dbPromise = undefined;
    });
    return p;
  };
  return {
    async add(replay) {
      try {
        const d = await db();
        const tx = d.transaction('replays', 'readwrite');
        await tx.store.add({ savedAt: now(), replay });
        const keys = await tx.store.getAllKeys();
        for (const k of keys.slice(0, Math.max(0, keys.length - max))) await tx.store.delete(k);
        await tx.done;
      } catch (e) {
        notify(REPLAY_NOT_SAVED);
        throw e;
      }
    },
    async list() {
      const d = await db();
      const keys = await d.getAllKeys('replays');
      const out: ReplayEntry[] = [];
      for (const id of keys) {
        const v = await d.get('replays', id);
        if (v) out.push({ id, ...v });
      }
      return out.reverse();
    },
  };
}
