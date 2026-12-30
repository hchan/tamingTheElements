/** Best Survival win streak: local only (localStorage, synchronous), default 0. Read by the Versus pick-screen caption and the Survival results note. */
import { safeLocalStorage } from './storage/local-save-store';
import { tester } from './tester/session';
export const SURVIVAL_KEY = 'tte.survivalBest';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function read(store: Store | undefined): number {
  try {
    const v: unknown = JSON.parse(tester.recordStorage(store)?.getItem(SURVIVAL_KEY) ?? '0');
    return typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

export function survivalBest(store: Store | undefined = safeLocalStorage()): number {
  return read(store);
}

/** Keeps `wins` only when it is a non-negative integer higher than the stored best. */
export function recordSurvivalWins(wins: number, store: Store | undefined = safeLocalStorage()): void {
  if (!Number.isInteger(wins) || wins < 0 || wins <= read(store)) return;
  try {
    tester.recordStorage(store)?.setItem(SURVIVAL_KEY, JSON.stringify(wins));
  } catch {
    /* storage unavailable: the best streak just does not persist */
  }
}
