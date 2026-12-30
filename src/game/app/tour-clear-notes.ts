/**
 * World Tour wins whose count has not reached the save, one entry per write. Both tabs share the key, so a tab changes only
 * the entry it names: one slot for all let a tab's saved win forget the other tab's refused one. An entry storage refuses
 * is held by the page.
 */
import { isRecord, type StorageAdapter } from '../platform/storage/save-store';
import { readStoredJson } from '../platform/storage/local-save-store';

const PENDING_KEY = 'tte.pendingTourClear';
export type Marks = StorageAdapter | undefined;

export interface Note {
  readonly id: string;
  /** The count the write started from (null when none can have landed). Not read once `refused`. */
  readonly from: number | null;
  readonly wins: number;
  /** The save's `createdTime`: a win is never added to another game. */
  readonly game?: number | undefined;
  /** A write was refused or never made: the wins are owed, not on their way (another tab's may be). */
  readonly refused?: boolean;
}

interface Held {
  readonly note: Note;
  /** Storage has an older copy: once that is gone, another tab has dealt with the entry. */
  readonly over: boolean;
}

const refusedByStorage = new WeakMap<object, Map<string, Held>>();
const NO_STORAGE = {};
function heldBy(marks: Marks): Map<string, Held> {
  const owner = marks ?? NO_STORAGE;
  const held = refusedByStorage.get(owner) ?? new Map<string, Held>();
  refusedByStorage.set(owner, held);
  return held;
}

export const newNoteId = (): string => crypto.getRandomValues(new Uint32Array(2)).join('-');

/** Only an entry as written counts: a damaged one must not add a clear. A single object is the earlier shape. */
function parseNote(noted: unknown): Note | undefined {
  if (!isRecord(noted)) return undefined;
  const { id = 'single', from, wins = 1, game, refused } = noted;
  if (typeof id !== 'string' || (from !== null && typeof from !== 'number')) return undefined;
  if (typeof wins !== 'number' || !Number.isSafeInteger(wins) || wins < 1) return undefined;
  return { id, from, wins, game: typeof game === 'number' ? game : undefined, refused: refused === true || refused === 1 };
}

/** `refused` as 0 or 1, one width: marking or unmarking it does not grow the text, so full storage takes the change. */
const text = (notes: readonly Note[]): string =>
  JSON.stringify(notes.map(({ id, from, wins, game, refused }) => ({ id, from, wins, game, refused: refused ? 1 : 0 })));

function storedNotes(marks: Marks): Note[] {
  const noted = readStoredJson(marks, PENDING_KEY);
  return (Array.isArray(noted) ? (noted as unknown[]) : [noted]).map(parseNote).filter((n) => n !== undefined);
}

export function readNotes(marks: Marks): Note[] {
  const notes = new Map(storedNotes(marks).map((n) => [n.id, n]));
  const held = heldBy(marks);
  for (const [id, h] of held) {
    if (h.over && !notes.has(id)) held.delete(id);
    else notes.set(id, h.note);
  }
  return [...notes.values()];
}

export const hasNote = (marks: Marks, id: string): boolean => readNotes(marks).some((n) => n.id === id);

/** Adds or replaces one entry; true when storage has a copy of it, so that its absence later means it was taken. */
export function putNote(marks: Marks, note: Note): boolean {
  const stored = storedNotes(marks);
  const had = stored.some((n) => n.id === note.id);
  try {
    if (marks) {
      marks.setItem(PENDING_KEY, text([...stored.filter((n) => n.id !== note.id), note]));
      heldBy(marks).delete(note.id);
      return true;
    }
  } catch {
    // quota or privacy mode: held below
  }
  heldBy(marks).set(note.id, { note, over: had });
  return had;
}

/**
 * Moves the wins of `others` into `into` in one write, so no tab sees them twice or not at all. When storage refuses it,
 * nothing moves and they stay owed where they are.
 */
export function mergeNotes(marks: Marks, into: Note, others: readonly Note[]): Note {
  if (others.length === 0) return into;
  const merged = { ...into, wins: others.reduce((sum, n) => sum + n.wins, into.wins) };
  const gone = new Set([into.id, ...others.map((n) => n.id)]);
  try {
    if (!marks) return into;
    marks.setItem(PENDING_KEY, text([...storedNotes(marks).filter((n) => !gone.has(n.id)), merged]));
  } catch {
    return into;
  }
  for (const id of gone) heldBy(marks).delete(id);
  return merged;
}

export function removeNote(marks: Marks, id: string): void {
  heldBy(marks).delete(id);
  const stored = storedNotes(marks);
  const rest = stored.filter((n) => n.id !== id);
  if (rest.length === stored.length) return;
  try {
    if (rest.length === 0) marks?.removeItem(PENDING_KEY);
    else marks?.setItem(PENDING_KEY, text(rest));
  } catch {
    // blocked: the entry's `from` keeps a landed write from being added again
  }
}

export function dropNotes(marks: Marks): void {
  heldBy(marks).clear();
  try {
    marks?.removeItem(PENDING_KEY);
  } catch {
    // blocked: a win is never added to another game
  }
}
