/** Which heroes' "Learn this hero" lessons were read: local only (localStorage, synchronous), default none. */
import { safeLocalStorage } from './storage/local-save-store';
const KEY = 'tte.heroLessonsDone';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStore(): Store | undefined {
  return safeLocalStorage();
}

function read(store: Store | undefined): string[] {
  try {
    const v: unknown = JSON.parse(store?.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function isHeroLessonDone(id: string, store: Store | undefined = defaultStore()): boolean {
  return read(store).includes(id);
}

export function markHeroLessonDone(id: string, store: Store | undefined = defaultStore()): void {
  const done = read(store);
  if (done.includes(id)) return;
  try {
    store?.setItem(KEY, JSON.stringify([...done, id]));
  } catch {
    /* storage unavailable: the chip just does not persist */
  }
}
