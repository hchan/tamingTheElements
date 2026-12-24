/** Ladder climb position: local only (localStorage, synchronous), its own key, reset when the season changes. Never touches the save's Online `ladder` (Elo) field. */
import { safeLocalStorage } from './storage/local-save-store';
const KEY = 'tte.climb';

export const CLIMB_RUNGS = 20;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

interface ClimbRecord {
  readonly season: string;
  readonly rung: number;
}

function read(store: Store | undefined): ClimbRecord | undefined {
  try {
    const v: unknown = JSON.parse(store?.getItem(KEY) ?? 'null');
    if (typeof v !== 'object' || v === null) return undefined;
    const r = v as Record<string, unknown>;
    if (typeof r.season !== 'string' || typeof r.rung !== 'number' || !Number.isInteger(r.rung) || r.rung < 1 || r.rung > CLIMB_RUNGS) return undefined;
    return { season: r.season, rung: r.rung };
  } catch {
    return undefined;
  }
}

/** The stored rung for `season`, or 1 (the bottom) when nothing is stored or it belongs to another season. */
export function climbRung(season: string, store: Store | undefined = safeLocalStorage()): number {
  const r = read(store);
  return r?.season === season ? r.rung : 1;
}

/** Stores `rung` for `season`, replacing any other season's record. Ignores a non-integer or below-1 rung. */
export function recordClimbRung(season: string, rung: number, store: Store | undefined = safeLocalStorage()): void {
  if (!Number.isInteger(rung) || rung < 1 || season === '') return;
  try {
    store?.setItem(KEY, JSON.stringify({ season, rung }));
  } catch {
    /* storage unavailable: the climb just does not persist */
  }
}
