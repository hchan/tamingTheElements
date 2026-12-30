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
import { readStoredJson, safeLocalStorage } from '../platform/storage/local-save-store';
import { isRecord, type Rebase, type SaveStore, type StorageAdapter } from '../platform/storage/save-store';
import { forgetStored, heldText, writeOrHold } from './held-storage';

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
 * A win whose count has not reached the save. The run is stored at once but the save is async and may be refused, so the
 * win is noted synchronously first and stays noted until a write takes it: the next visit to the World Tour tries again.
 * `from` is the count a write in flight started from (null when none can have landed), so one that landed before a reload
 * is not added twice. `game` is the save's `createdTime`: a win is never added to another game.
 */
const PENDING_KEY = 'tte.pendingTourClear';
type Marks = StorageAdapter | undefined;

interface Note {
  readonly from: number | null;
  readonly wins: number;
  readonly game?: number | undefined;
  /** A write was refused or never made: the wins are owed, not on their way (another tab's may be). */
  readonly refused?: boolean;
}

/** A note storage refuses is held by the page. */
function writeNote(marks: Marks, note: Note): void {
  writeOrHold(marks, PENDING_KEY, JSON.stringify(note));
}

function readNote(marks: Marks): Note | undefined {
  const held = heldText(marks, PENDING_KEY);
  const noted = readStoredJson(held === undefined ? marks : { getItem: () => held }, PENDING_KEY);
  if (!isRecord(noted)) return undefined;
  // Only a note as written counts: a damaged one must not add a clear.
  const { from, wins = 1, game, refused } = noted;
  if (from !== null && typeof from !== 'number') return undefined;
  if (typeof wins !== 'number' || !Number.isSafeInteger(wins) || wins < 1) return undefined;
  return { from, wins, game: typeof game === 'number' ? game : undefined, refused: refused === true };
}

/** Forgets the noted wins: they are saved, or their game is gone. */
export function dropPendingTourClear(marks: Marks = safeLocalStorage()): void {
  forgetStored(marks, PENDING_KEY);
}

/** Whether `note` may still be added to `save`: the same game, and no write of it can have landed. */
const owedTo = (note: Note, save: SaveV2): boolean =>
  (note.game === undefined || note.game === save.createdTime) && (note.from === null || note.from === save.tourClears);

/**
 * Writes `wins` over `loaded`; null when refused, and then they stay noted. `retry` adds only while the count is still
 * the one read: the other tab, or a write still in flight, may have added them.
 */
async function writeWins(store: SaveStore, marks: Marks, loaded: SaveV2, wins: number, retry: boolean): Promise<number | null> {
  const game = loaded.createdTime;
  const read = loaded.tourClears;
  // Added to the count as stored when it is written: the other tab may have added one since the read.
  const add: Rebase = (latest) => {
    if (latest.createdTime !== game || (retry && latest.tourClears !== read)) return latest;
    writeNote(marks, { from: latest.tourClears, wins, game });
    return { ...latest, tourClears: latest.tourClears + wins };
  };
  const saved = await store.save(add(loaded), add).catch(() => undefined);
  if (!saved?.ok) {
    writeNote(marks, { from: null, wins, game, refused: true });
    return null;
  }
  dropPendingTourClear(marks);
  return saved.value.tourClears;
}

/** Adds one clear to the saved counter; resolves to the new count, or null when the save could not be read or written. */
export async function recordTourClear(store: SaveStore = defaultStore(), marks: Marks = safeLocalStorage()): Promise<number | null> {
  if (tester.usesThrowawaySlot()) return countThrowaway();
  const noted = readNote(marks);
  const earlier = noted?.refused ? noted : undefined; // owed wins are written with this one
  const mine: Note = { from: null, wins: (earlier?.wins ?? 0) + 1, game: earlier?.game };
  writeNote(marks, mine); // before the first await: the caller stores the run next
  try {
    const loaded = await store.load();
    if (loaded.ok) {
      const owed = earlier && owedTo(earlier, loaded.value) ? earlier.wins : 0;
      return await writeWins(store, marks, loaded.value, owed + 1, false);
    }
  } catch {
    // unread: owed, as below
  }
  writeNote(marks, { ...mine, refused: true });
  return null;
}

async function finishNoted(store: SaveStore, marks: Marks): Promise<number | null> {
  try {
    const loaded = await store.load();
    if (!loaded.ok) return null;
    // Read again: a write that was still in flight may have finished meanwhile.
    const note = readNote(marks);
    if (!note || !owedTo(note, loaded.value)) {
      dropPendingTourClear(marks);
      return loaded.value.tourClears;
    }
    return await writeWins(store, marks, loaded.value, note.wins, true);
  } catch {
    return null;
  }
}

/** Writes wins not yet counted; undefined when there are none (nothing to wait for or report). */
export function finishPendingTourClear(store: SaveStore = defaultStore(), marks: Marks = safeLocalStorage()): Promise<number | null> | undefined {
  return readNote(marks) ? finishNoted(store, marks) : undefined;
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
