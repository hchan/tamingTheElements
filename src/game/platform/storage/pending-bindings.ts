/**
 * Key changes still on their way to the save. The save store is async (IndexedDB) and start-up reads its localStorage
 * mirror, so a reload right after a rebind would bring back the old keys. A change is noted here synchronously, the note
 * is removed once the write has an outcome, and a note still there at the next start is finished then.
 */
import type { SaveV2 } from '@core/menu-index';
import { isRecord, type SaveStore, type StorageAdapter } from './save-store';
import { readStoredJson, safeLocalStorage } from './local-save-store';

const KEY = 'tte.pendingKeyBindings';

/** What a save holds under `keyBindings`; undefined means the default keys. */
export type KeyRecord = SaveV2['keyBindings'];

export function withKeyRecord(save: SaveV2, keys: KeyRecord): SaveV2 {
  const next: SaveV2 = { ...save };
  delete next.keyBindings;
  return keys === undefined ? next : { ...next, keyBindings: keys };
}

function drop(storage: StorageAdapter | undefined, note: string): void {
  try {
    // A later change owns the entry now: leave it for that change's write to remove.
    if (storage?.getItem(KEY) === note) storage.removeItem(KEY);
  } catch {
    // Blocked storage holds no note either.
  }
}

let changes = 0;

/** Notes a change about to be written; call the returned function when the write has succeeded or failed. */
export function notePendingBindings(keys: KeyRecord, storage: StorageAdapter | undefined = safeLocalStorage()): () => void {
  changes += 1;
  const note = JSON.stringify({ change: `${String(Date.now())}.${String(changes)}`, keys: keys ?? null });
  try {
    storage?.setItem(KEY, note);
  } catch {
    // Full or blocked storage: the change still applies and is still written the normal way.
  }
  return () => {
    drop(storage, note);
  };
}

/**
 * Start-up half: `save` with a noted change applied, which is also written through `store`. The note stays until that
 * write succeeds. Without a note, `save` is returned as it is.
 */
export function finishPendingBindings(
  save: SaveV2,
  store: SaveStore,
  storage: StorageAdapter | undefined = safeLocalStorage(),
): SaveV2 {
  const noted = readStoredJson(storage, KEY);
  // A note holds the keys, or null for the default ones; anything else is damaged and must not reset the saved keys.
  if (!isRecord(noted) || !(noted['keys'] === null || isRecord(noted['keys']))) return save;
  const note = JSON.stringify(noted);
  const keys = isRecord(noted['keys']) ? (noted['keys'] as KeyRecord) : undefined;
  void store
    .load()
    .then(async (r) => {
      const change = (latest: SaveV2): SaveV2 => withKeyRecord(latest, keys);
      if (r.ok && (await store.save(change(r.value), change)).ok) drop(storage, note);
    })
    .catch(() => undefined);
  return withKeyRecord(save, keys);
}
