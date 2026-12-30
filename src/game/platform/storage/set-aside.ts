/** A record kept outside the save that cannot be read: its text is set aside and the player is told, once per damaged text. */
import { notify } from './notices';

export const MEDALS_UNREADABLE = 'Your saved Bonus Stage medals could not be read, so some or all count from zero.';
export const SURVIVAL_UNREADABLE = 'Your saved Survival best could not be read, so it starts again.';
export const DAILY_UNREADABLE = 'Some saved Daily Challenge results could not be read, so they are not shown.';
export const CLIMB_UNREADABLE = 'Some of your saved Ladder climb could not be read, so that part starts again.';

/** The text of a damaged record goes under this suffix, where nothing writes over it in play. */
const SET_ASIDE_SUFFIX = '.damaged';

type Store = Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>;

/** Call before the record at `key` can be written over. Silent when this same `text` was already set aside. */
export function setAside(storage: Store | undefined, key: string, text: string, message: string): void {
  try {
    if (storage?.getItem(key + SET_ASIDE_SUFFIX) === text) return;
    storage?.setItem?.(key + SET_ASIDE_SUFFIX, text);
  } catch {
    // Full or blocked: the player is still told.
  }
  notify(message);
}
