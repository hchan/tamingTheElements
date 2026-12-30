/**
 * Text storage refused is held by the page. Apart from `tour-store` so the menu entry can use it without the sim:
 * this module imports nothing.
 */

/** The slice of Storage needed; structural, so a fake works in Node and `localStorage` fits. */
export interface HeldStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface Held {
  readonly text: string;
  /** What storage held when it refused `text`: anything else there now is newer (another tab) and wins. */
  readonly over: string | null;
}

/** Texts storage refused, by key, so leaving a screen does not lose one while the page stays open. */
const refused = new WeakMap<object, Map<string, Held>>();
const NO_STORAGE = {};
const heldBy = (storage: HeldStorage | undefined): Map<string, Held> => {
  const owner = storage ?? NO_STORAGE;
  const held = refused.get(owner) ?? new Map<string, Held>();
  refused.set(owner, held);
  return held;
};

function storedText(storage: HeldStorage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** The held text for `key` while it is still the latest, else undefined. */
export function heldText(storage: HeldStorage | undefined, key: string): string | undefined {
  const held = heldBy(storage).get(key);
  return held && held.over === storedText(storage, key) ? held.text : undefined;
}

/** Writes `text` under `key`; false when storage is missing or refuses, and then the page holds it. */
export function writeOrHold(storage: HeldStorage | undefined, key: string, text: string): boolean {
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
export function forgetStored(storage: HeldStorage | undefined, key: string): boolean {
  heldBy(storage).delete(key);
  try {
    if (storage === undefined) return false;
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
