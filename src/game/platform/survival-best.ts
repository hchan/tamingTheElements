/** Best Survival win streak: local only (localStorage, synchronous), default 0. Read by the Versus pick-screen caption and the Survival results note. */
import { safeLocalStorage } from './storage/local-save-store';
import { SURVIVAL_UNREADABLE, setAside } from './storage/set-aside';
import { tester } from './tester/session';
export const SURVIVAL_KEY = 'tte.survivalBest';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function read(store: Store | undefined): number {
  let records: Store | undefined;
  let text: string | null;
  try {
    records = tester.recordStorage(store);
    text = records?.getItem(SURVIVAL_KEY) ?? null;
  } catch {
    return 0;
  }
  if (text === null) return 0;
  try {
    const v: unknown = JSON.parse(text);
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0) return v;
  } catch {
    // damaged, as below
  }
  setAside(records, SURVIVAL_KEY, text, SURVIVAL_UNREADABLE);
  return 0;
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
