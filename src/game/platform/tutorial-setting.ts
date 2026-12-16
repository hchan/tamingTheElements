/** "Practice finished" flag: local only (localStorage, synchronous, so no async save to wait on), default off. */
import { readLocalFlag, writeLocalFlag } from './storage/local-flag';
import { safeLocalStorage } from './storage/local-save-store';
const KEY = 'tte.tutorialDone';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function getTutorialDone(store: Store | undefined = safeLocalStorage()): boolean {
  return readLocalFlag(KEY, store);
}

export function setTutorialDone(done: boolean, store: Store | undefined = safeLocalStorage()): void {
  writeLocalFlag(KEY, done, store);
}
