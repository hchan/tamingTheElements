/**
 * What a history entry remembers, so browser Back, Forward and reload can redraw it: the page it was opened from and, on the
 * replay viewer, the replay on screen. Memory forgets both.
 */
export interface EntryState {
  readonly openedFrom?: unknown;
  readonly watched?: unknown;
}

export function entryState(): EntryState {
  return (window.history.state as EntryState | null) ?? {};
}

/** Puts `watched` on the current entry; a browser that refuses one this big keeps none, never an older one. */
export function keepWatched(watched: unknown): void {
  const rest = entryState().openedFrom === undefined ? {} : { openedFrom: entryState().openedFrom };
  try {
    window.history.replaceState({ ...rest, watched }, '');
  } catch {
    window.history.replaceState(rest, '');
  }
}
