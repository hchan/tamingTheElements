/** Shared on/off flag kept in a Storage-like store as '1' or '0'; storage failures read as off and never throw. */
import { orPageStorage } from './local-save-store';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function readLocalFlag(key: string, store: Store | undefined): boolean {
  try {
    return orPageStorage(store).getItem(key) === '1';
  } catch {
    return false;
  }
}

export function writeLocalFlag(key: string, on: boolean, store: Store | undefined): void {
  try {
    orPageStorage(store).setItem(key, on ? '1' : '0');
  } catch {
    /* storage unavailable: the flag just does not persist */
  }
}
