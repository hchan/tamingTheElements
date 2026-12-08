/** "Practice finished" flag: local only (localStorage, synchronous, so no async save to wait on), default off. */
import { safeLocalStorage } from './storage/local-save-store';
const KEY = 'tte.tutorialDone';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStore(): Store | undefined {
  return safeLocalStorage();
}

export function getTutorialDone(store: Store | undefined = defaultStore()): boolean {
  try {
    return store?.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setTutorialDone(done: boolean, store: Store | undefined = defaultStore()): void {
  try {
    store?.setItem(KEY, done ? '1' : '0');
  } catch {
    /* storage unavailable: the flag just does not persist */
  }
}
