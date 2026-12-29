import { parseRun, serializeRun, type TourRun } from './tour-model';
import { safeLocalStorage } from '../platform/storage/local-save-store';

/** World Tour (FUN-DESIGN 2.18) keeps its run in its own key: never the Classic save, the settings or the Tester state. */
export const TOUR_KEY = 'tte.tour.v1';

/** The slice of Storage the Tour needs; structural, so a fake works in Node and `localStorage` fits. */
export interface TourStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Browser localStorage, or undefined when unavailable (private mode, blocked). Touches the global only when called. */
export function browserTourStorage(): TourStorage | undefined {
  return safeLocalStorage();
}

interface Held {
  readonly text: string;
  /** What storage held when it refused `text`: anything else there now is newer (another tab) and wins. */
  readonly over: string | null;
}

/** Runs storage refused, by key, so leaving a screen does not lose one while the page stays open. */
const refused = new WeakMap<object, Map<string, Held>>();
const NO_STORAGE = {};
const heldBy = (storage: TourStorage | undefined): Map<string, Held> => {
  const owner = storage ?? NO_STORAGE;
  const held = refused.get(owner) ?? new Map<string, Held>();
  refused.set(owner, held);
  return held;
};

function storedText(storage: TourStorage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** The held text for `key` while it is still the latest, else undefined. */
export function heldText(storage: TourStorage | undefined, key: string): string | undefined {
  const held = heldBy(storage).get(key);
  return held && held.over === storedText(storage, key) ? held.text : undefined;
}

/** Writes `text` under `key`; false when storage is missing or refuses, and then the page holds it. */
export function writeOrHold(storage: TourStorage | undefined, key: string, text: string): boolean {
  try {
    if (storage !== undefined) {
      storage.setItem(key, text);
      heldBy(storage).delete(key);
      return true;
    }
  } catch {
    // quota or privacy mode: held below
  }
  heldBy(storage).set(key, { text, over: storedText(storage, key) });
  return false;
}

/** Drops `key`, held copy included; false when storage is missing or refuses. */
export function forgetStored(storage: TourStorage | undefined, key: string): boolean {
  heldBy(storage).delete(key);
  try {
    if (storage === undefined) return false;
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** The saved run, or undefined when there is none, it is corrupt, or storage is missing or throws. */
export function loadRun(storage: TourStorage | undefined): TourRun | undefined {
  try {
    return parseRun(heldText(storage, TOUR_KEY) ?? storage?.getItem(TOUR_KEY));
  } catch {
    return undefined;
  }
}

/** Saves the run; false when storage is missing or refuses (quota, private mode), and then it lasts as long as the page. */
export function saveRun(storage: TourStorage | undefined, run: TourRun): boolean {
  return writeOrHold(storage, TOUR_KEY, serializeRun(run));
}

/** Forgets the saved run; false when storage is missing or refuses. */
export function clearRun(storage: TourStorage | undefined): boolean {
  return forgetStored(storage, TOUR_KEY);
}
