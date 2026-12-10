/** "Record playtests" setting: local only, default off. Nothing is recorded or stored while it is off. */
import { safeLocalStorage } from './storage/local-save-store';
const KEY = 'tte.recordPlaytests';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function getRecordSetting(store: Store | undefined = safeLocalStorage()): boolean {
  try {
    return store?.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setRecordSetting(on: boolean, store: Store | undefined = safeLocalStorage()): void {
  try {
    store?.setItem(KEY, on ? '1' : '0');
  } catch {
    /* storage unavailable: the setting just does not persist */
  }
}
