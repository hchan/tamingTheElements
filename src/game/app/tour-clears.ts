/**
 * World Tour clear counter: a won run adds one to `save.tourClears` (schema v2), and the victory card shows the
 * title it earns. Never throws: a failed load or save skips the update (the counter is a nicety).
 */
import { el } from '@ui/dom';
import { titleForTourClears } from '@ui/screens/titles';
import { createSaveStore } from '../platform/storage/create-save-store';
import { readStoredJson, safeLocalStorage } from '../platform/storage/local-save-store';
import { isRecord, type Rebase, type SaveStore, type StorageAdapter } from '../platform/storage/save-store';

/** The player's real save (IndexedDB, mirrored to localStorage), as the rest of the app uses it. */
function defaultStore(): SaveStore {
  return createSaveStore(() => Date.now());
}

/**
 * A win whose count is still on its way to the save. The run is stored at once but the save is async, so a reload between
 * the two used to lose the clear. The note is written synchronously first; `from` is the count before this win (null
 * until the save has been read), and a note still there the next time the World Tour opens is finished then.
 */
const PENDING_KEY = 'tte.pendingTourClear';
type Marks = StorageAdapter | undefined;

function writeNote(marks: Marks, from: number | null): void {
  try {
    marks?.setItem(PENDING_KEY, JSON.stringify({ from }));
  } catch {
    // Full or blocked storage: the count is still written the normal way.
  }
}

function readNote(marks: Marks): { readonly from: number | null } | undefined {
  const noted = readStoredJson(marks, PENDING_KEY);
  if (!isRecord(noted)) return undefined;
  // Only a note as written counts: a damaged one must not add a clear.
  const from = noted['from'];
  return from === null || typeof from === 'number' ? { from } : undefined;
}

function dropNote(marks: Marks): void {
  try {
    marks?.removeItem(PENDING_KEY);
  } catch {
    // Blocked storage holds no note either.
  }
}

/** Adds one clear to the saved counter; resolves to the new count, or null when the save could not be read or written. */
export async function recordTourClear(store: SaveStore = defaultStore(), marks: Marks = safeLocalStorage()): Promise<number | null> {
  writeNote(marks, null); // before the first await: the caller stores the run next
  try {
    const loaded = await store.load();
    if (!loaded.ok) return null;
    // Added to the count as stored when it is written: the other tab may have added one since the read.
    const add: Rebase = (latest) => {
      writeNote(marks, latest.tourClears);
      return { ...latest, tourClears: latest.tourClears + 1 };
    };
    const saved = await store.save(add(loaded.value), add);
    return saved.ok ? saved.value.tourClears : null;
  } catch {
    return null;
  } finally {
    dropNote(marks); // the write has an outcome (a failed one is said on the card)
  }
}

async function finishNoted(store: SaveStore, marks: Marks): Promise<number | null> {
  try {
    const loaded = await store.load();
    if (!loaded.ok) return null;
    const now = loaded.value.tourClears;
    // Read again: a write that was still in flight may have finished meanwhile.
    const note = readNote(marks);
    if (!note || (note.from !== null && note.from !== now)) {
      dropNote(marks);
      return now;
    }
    writeNote(marks, now);
    // Only while the count is still the noted one: the other tab, or the write still in flight, may have added it.
    const add: Rebase = (latest) => (latest.tourClears === now ? { ...latest, tourClears: now + 1 } : latest);
    const saved = await store.save(add(loaded.value), add);
    if (!saved.ok) return null;
    dropNote(marks);
    return saved.value.tourClears;
  } catch {
    return null;
  }
}

/** Writes a clear the last page did not finish; undefined when there is none (nothing to wait for or report). */
export function finishPendingTourClear(store: SaveStore = defaultStore(), marks: Marks = safeLocalStorage()): Promise<number | null> | undefined {
  return readNote(marks) ? finishNoted(store, marks) : undefined;
}

async function loadTourClears(): Promise<number | null> {
  try {
    const res = await defaultStore().load();
    return res.ok ? res.value.tourClears : null;
  } catch {
    return null;
  }
}

/** Appends "Tour: X" to a results card once the count is known (after `ready`); nothing without a title. */
export async function appendTourClearTitle(
  card: HTMLElement,
  ready: Promise<unknown> = Promise.resolve(),
  load: () => Promise<number | null> = loadTourClears,
): Promise<void> {
  let clears: number | null;
  try {
    await ready;
    clears = await load();
  } catch {
    return; // a failed count leaves the card as it is (the caller does not await)
  }
  const earned = titleForTourClears(clears ?? 0);
  if (!earned) return;
  const row = el('p', 'playerTitle', `Tour: ${earned}`);
  row.id = 'tourClearTitle';
  card.append(row);
}
