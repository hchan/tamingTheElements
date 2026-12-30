import { parseRun, serializeRun, type TourRun } from './tour-model';
import { safeLocalStorage } from '../platform/storage/local-save-store';
import { forgetStored, heldText, writeOrHold, type HeldStorage } from './held-storage';

/** World Tour (FUN-DESIGN 2.18) keeps its run in its own key: never the Classic save, the settings or the Tester state. */
export const TOUR_KEY = 'tte.tour.v1';

/** The slice of Storage the Tour needs. */
export type TourStorage = HeldStorage;

export { forgetStored, heldText, writeOrHold };

/** Browser localStorage, or undefined when unavailable (private mode, blocked). Touches the global only when called. */
export function browserTourStorage(): TourStorage | undefined {
  return safeLocalStorage();
}

/** The saved run, or undefined when there is none, it is corrupt, or storage is missing or throws. */
export function loadRun(storage: TourStorage | undefined): TourRun | undefined {
  try {
    return parseRun(heldText(storage, TOUR_KEY) ?? storage?.getItem(TOUR_KEY));
  } catch {
    return undefined;
  }
}

/** Saves the run; false when storage is missing or refuses (quota, private mode), and then it lasts as long as the page. */
export function saveRun(storage: TourStorage | undefined, run: TourRun): boolean {
  return writeOrHold(storage, TOUR_KEY, serializeRun(run));
}

/** Forgets the saved run; false when storage is missing or refuses. */
export function clearRun(storage: TourStorage | undefined): boolean {
  return forgetStored(storage, TOUR_KEY);
}
