/**
 * Anonymous display name constants and storage surface. The live validator is `checkDisplayName` in src/game/app/display-name.ts.
 */

export const NAME_MIN = 2;
export const NAME_MAX = 16;
export const NAME_STORAGE_KEY = 'tte.displayName';

/** Minimal storage surface (a subset of `Storage`). */
export interface NameStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
