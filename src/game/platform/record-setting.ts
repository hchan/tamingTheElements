/** "Record playtests" setting: local only, default off. Nothing is recorded or stored while it is off. */
import { readLocalFlag, writeLocalFlag } from './storage/local-flag';
import { safeLocalStorage } from './storage/local-save-store';
export const RECORD_KEY = 'tte.recordPlaytests';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function getRecordSetting(store: Store | undefined = safeLocalStorage()): boolean {
  return readLocalFlag(RECORD_KEY, store);
}

export function setRecordSetting(on: boolean, store: Store | undefined = safeLocalStorage()): void {
  writeLocalFlag(RECORD_KEY, on, store);
}
