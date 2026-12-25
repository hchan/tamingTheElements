/**
 * The main menu's "new here" pointer to Practice: wanted until a lesson was tried or finished, or a fight was won. Local only
 * (localStorage, like the Practice-finished flag): a blocked or damaged store reads as "still new" and never throws.
 */
import { readLocalFlag, writeLocalFlag } from './storage/local-flag';
import { safeLocalStorage } from './storage/local-save-store';
import { getTutorialDone } from './tutorial-setting';

export const PRACTICE_POINTER_KEY = 'tte.practicePointerOff';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function practicePointerWanted(store: Store | undefined = safeLocalStorage()): boolean {
  return !readLocalFlag(PRACTICE_POINTER_KEY, store) && !getTutorialDone(store);
}

export function retirePracticePointer(store: Store | undefined = safeLocalStorage()): void {
  writeLocalFlag(PRACTICE_POINTER_KEY, true, store);
}

const watched = new WeakSet<Window>();

/** A lesson (or a hero drill) opened in this window counts as tried. Call it once the app starts; later calls do nothing. */
export function watchLessonVisits(win: Window | undefined = typeof window === 'undefined' ? undefined : window): void {
  if (!win || watched.has(win)) return;
  watched.add(win);
  const note = (): void => {
    if (win.location.hash.startsWith('#tutorial')) retirePracticePointer();
  };
  win.addEventListener('hashchange', note);
  note();
}
