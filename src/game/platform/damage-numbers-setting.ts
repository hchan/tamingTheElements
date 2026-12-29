import { orPageStorage } from './storage/local-save-store';

/**
 * Whether the floating damage numbers are shown. Device-local like the game speed (localStorage, not the save). Default on; only the
 * stored value 'off' hides them, so a bad value or a throwing store keeps them visible.
 */
export const DAMAGE_NUMBERS_KEY = 'tte.damageNumbers';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function readDamageNumbers(store: Pick<Store, 'getItem'> | undefined): boolean {
  try {
    return orPageStorage(store).getItem(DAMAGE_NUMBERS_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function writeDamageNumbers(show: boolean, store: Store | undefined): void {
  try {
    orPageStorage(store).setItem(DAMAGE_NUMBERS_KEY, show ? 'on' : 'off');
  } catch {
    // not persisted; nothing else to do
  }
}
