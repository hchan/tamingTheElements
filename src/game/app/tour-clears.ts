/**
 * World Tour clear counter: a won run adds one to `save.tourClears` (schema v2), and the victory card shows the
 * title it earns. Never throws: a failed load or save skips the update (the counter is a nicety).
 */
import { el } from '@ui/dom';
import { titleForTourClears } from '@ui/screens/titles';
import { createSaveStore } from '../platform/storage/create-save-store';
import type { SaveStore } from '../platform/storage/save-store';

/** The player's real save (IndexedDB, mirrored to localStorage), as the rest of the app uses it. */
function defaultStore(): SaveStore {
  return createSaveStore(() => Date.now());
}

/** Adds one clear to the saved counter; resolves to the new count, or null when the save could not be read or written. */
export async function recordTourClear(store: SaveStore = defaultStore()): Promise<number | null> {
  try {
    const loaded = await store.load();
    if (!loaded.ok) return null;
    const tourClears = loaded.value.tourClears + 1;
    const saved = await store.save({ ...loaded.value, tourClears });
    return saved.ok ? tourClears : null;
  } catch {
    return null;
  }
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
