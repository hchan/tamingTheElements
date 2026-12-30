import { ACTION_LABELS, actionKeyLabel, migrateBindings, type Bindings, type GameAction } from './bindings';
import { safeLocalStorage } from '../storage/local-save-store';

/** One-time "the number keys moved" note for returning players (shown on the Help screen; the flag lives in localStorage, never the save). */
export const KEYS_MOVED_KEY = 'tte.keysMovedNote';
/** Stored states: absent = not decided yet, 'pending' = show, 'no' = never (new player), 'done' = dismissed. */
export type KeysMovedState = 'pending' | 'no' | 'done';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The numbered action row, in key order. */
const MOVED_ACTIONS: readonly GameAction[] = ['trap', 'weather', 'super', 'guard', 'dash', 'charge', 'slot3', 'slot4'];

/** The first-run hint's flag (first-run-hint.ts FIRST_RUN_KEY, pinned by a test); read here so the menu entry does not import the sim barrel. */
export const FIRST_RUN_FLAG = 'tte.firstRunHint';

function readKey(store: Store | undefined, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function read(store: Store | undefined): string | null {
  return readKey(store, KEYS_MOVED_KEY);
}

function write(store: Store | undefined, v: KeysMovedState): void {
  try {
    store?.setItem(KEYS_MOVED_KEY, v);
  } catch {
    /* private mode: the note just shows again next time */
  }
}

/**
 * Decides once, before the saved bindings are parsed: a save holding key bindings without the `_v` marker is about to be migrated,
 * and the note is due only if that moves a key (a player's own keys stay put). Without such a record, a player who has played before
 * has the old numbers in their fingers; a brand-new player gets no note. Later calls change nothing.
 */
export function decideKeysMovedNote(rawBindings: unknown, store: Store | undefined = safeLocalStorage()): void {
  if (read(store) !== null) return;
  const playedBefore = readKey(store, FIRST_RUN_FLAG) === '1';
  const hasUnversioned = typeof rawBindings === 'object' && rawBindings !== null && !Array.isArray(rawBindings) && !('_v' in rawBindings);
  const moved = hasUnversioned ? migrateBindings(rawBindings as Record<string, unknown>).migrated.size > 0 : playedBefore;
  write(store, moved ? 'pending' : 'no');
}

export function keysMovedNoteDue(store: Store | undefined = safeLocalStorage()): boolean {
  return read(store) === 'pending';
}

export function dismissKeysMovedNote(store: Store | undefined = safeLocalStorage()): void {
  if (read(store) === 'pending') write(store, 'done');
}

/** The note text, from action names and the keys the bar wears now. */
export function keysMovedText(b: Bindings): string {
  const parts = MOVED_ACTIONS.flatMap((a) => {
    const k = actionKeyLabel(b, a);
    return k === undefined ? [] : [`${a === 'slot3' ? 'Tag' : ACTION_LABELS[a]} ${k}`];
  });
  return `The number keys moved: ${parts.join(', ')}.`;
}
