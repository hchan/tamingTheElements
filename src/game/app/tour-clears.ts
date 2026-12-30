/**
 * World Tour clear counter: a won run adds one to `save.tourClears` (schema v2), and the victory card shows the
 * title it earns. Never throws: a failed load or save skips the update (the counter is a nicety).
 * In tester mode with "Keep cheat progress" off, the win is counted in the throwaway slot.
 */
import type { SaveV2 } from '@core/menu-index';
import { el } from '@ui/dom';
import { titleForTourClears } from '@ui/screens/titles';
import { createSaveStore } from '../platform/storage/create-save-store';
import { createTesterStore, tester } from '../platform/tester/session';
import { safeLocalStorage } from '../platform/storage/local-save-store';
import { type Rebase, type SaveStore } from '../platform/storage/save-store';
import { dropNotes, hasNote, mergeNotes, newNoteId, putNote, readNotes, removeNote, type Marks, type Note } from './tour-clear-notes';

/** The player's real save (IndexedDB, mirrored to localStorage), as the rest of the app uses it. */
function defaultStore(): SaveStore {
  return createSaveStore(() => Date.now());
}

/** The save in use now: the tester's throwaway slot while it is on, else the real one. */
function activeStore(): SaveStore {
  return createTesterStore(defaultStore(), tester, () => Date.now());
}

/** A cheated win: nothing is noted, so it can never be added to the real save later. */
async function countThrowaway(): Promise<number | null> {
  const slot = activeStore();
  const add: Rebase = (latest) => ({ ...latest, tourClears: latest.tourClears + 1 });
  const loaded = await slot.load();
  if (!loaded.ok) return null;
  const saved = await slot.save(add(loaded.value), add);
  return saved.ok ? saved.value.tourClears : null;
}

/**
 * A win is noted (`tour-clear-notes`) synchronously before its write: the run is stored at once but the save is async and
 * may be refused, so it stays noted until a write takes it and the next visit to the World Tour tries again.
 */

/** Forgets the noted wins: they are saved, or their game is gone. */
export function dropPendingTourClear(marks: Marks = safeLocalStorage()): void {
  dropNotes(marks);
}

/** Whether `note` may still be added to `save`: the same game, and no write of it can have landed. */
const owedTo = (note: Note, save: SaveV2): boolean =>
  (note.game === undefined || note.game === save.createdTime) && (note.refused === true || note.from === null || note.from === save.tourClears);

/**
 * Writes the noted wins over `loaded`; null when refused, and then they stay noted. `retry` adds only while the count is
 * still the one read: the other tab, or a write still in flight, may have added them. Nothing is added once the other tab
 * has taken the entry.
 */
async function writeWins(store: SaveStore, marks: Marks, loaded: SaveV2, note: Note, retry: boolean): Promise<number | null> {
  const game = loaded.createdTime;
  const read = loaded.tourClears;
  const { id, wins } = note;
  let kept = putNote(marks, { ...note, game });
  const found = { taken: false, skipped: false };
  // Added to the count as stored when it is written: the other tab may have added one since the read.
  const add: Rebase = (latest) => {
    found.taken = kept && !hasNote(marks, id);
    found.skipped = retry && latest.tourClears !== read;
    if (latest.createdTime !== game || found.taken || found.skipped) return latest;
    kept = putNote(marks, { id, from: latest.tourClears, wins, game });
    return { ...latest, tourClears: latest.tourClears + wins };
  };
  const saved = await store.save(add(loaded), add).catch(() => undefined);
  if (!saved?.ok) {
    // A retry marks only what is still there; the win's own write knows it is owed, even if the entry was given up.
    // A retry that found the count moved may have overlapped a write that landed unheard: it leaves the mark as it was.
    // `from` is kept: full storage takes a mark that does not grow the text.
    const now = readNotes(marks).find((n) => n.id === id);
    const refused = !found.skipped || note.refused === true || now?.refused === true;
    if (retry ? now : !found.taken) putNote(marks, { id, from: read, wins, game, refused });
    return null;
  }
  if (!found.skipped) removeNote(marks, id);
  return saved.value.tourClears;
}

/** Adds one clear to the saved counter; resolves to the new count, or null when the save could not be read or written. */
export async function recordTourClear(store: SaveStore = defaultStore(), marks: Marks = safeLocalStorage()): Promise<number | null> {
  if (tester.usesThrowawaySlot()) return countThrowaway();
  const mine: Note = { id: newNoteId(), from: null, wins: 1 };
  const kept = putNote(marks, mine); // before the first await: the caller stores the run next
  try {
    const loaded = await store.load();
    if (loaded.ok) {
      if (kept && !hasNote(marks, mine.id)) return loaded.value.tourClears; // the other tab wrote it
      // Owed wins are written with this one; those of another game are forgotten.
      const owed = readNotes(marks).filter((n) => n.refused && n.id !== mine.id);
      for (const n of owed) if (!owedTo(n, loaded.value)) removeNote(marks, n.id);
      const all = mergeNotes(marks, mine, owed.filter((n) => owedTo(n, loaded.value)));
      return await writeWins(store, marks, loaded.value, all, false);
    }
  } catch {
    // unread: owed, as below
  }
  putNote(marks, { ...mine, refused: true });
  return null;
}

async function finishNoted(store: SaveStore, marks: Marks): Promise<number | null> {
  try {
    let count: number | null = null;
    for (const { id } of readNotes(marks)) {
      const loaded = await store.load();
      if (!loaded.ok) return null;
      count = loaded.value.tourClears;
      // Read again: a write that was still in flight may have finished meanwhile.
      const note = readNotes(marks).find((n) => n.id === id);
      if (!note) continue;
      if (!owedTo(note, loaded.value)) removeNote(marks, id);
      else if ((count = await writeWins(store, marks, loaded.value, note, true)) === null) return null;
    }
    return count;
  } catch {
    return null;
  }
}

/** Writes wins not yet counted; undefined when there are none (nothing to wait for or report). */
export function finishPendingTourClear(store: SaveStore = defaultStore(), marks: Marks = safeLocalStorage()): Promise<number | null> | undefined {
  return readNotes(marks).length > 0 ? finishNoted(store, marks) : undefined;
}

async function loadTourClears(): Promise<number | null> {
  try {
    const res = await activeStore().load();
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
