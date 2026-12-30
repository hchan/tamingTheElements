/** Ladder climb position: local only (localStorage, synchronous), its own key, a fresh start each season. Never touches the save's Online `ladder` (Elo) field. */
import { safeLocalStorage } from './storage/local-save-store';
import { CLIMB_UNREADABLE, setAside } from './storage/set-aside';
import { tester } from './tester/session';
export const CLIMB_KEY = 'tte.climb';

export const CLIMB_RUNGS = 20;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

interface ClimbRecord {
  readonly season: string;
  readonly rung: number;
}

/** Older seasons are kept too: a computer clock set wrong for one fight must not wipe the rung of the real season. */
const SEASONS_KEPT = 4;

function record(v: unknown): ClimbRecord | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const r = v as Record<string, unknown>;
  if (typeof r.season !== 'string' || typeof r.rung !== 'number' || !Number.isInteger(r.rung) || r.rung < 1 || r.rung > CLIMB_RUNGS) return undefined;
  return { season: r.season, rung: r.rung };
}

/** The season last written (the top level of the record), then the older ones under `others`. */
function read(store: Store | undefined): ClimbRecord[] {
  let records: Store | undefined;
  let text: string | null;
  try {
    records = tester.recordStorage(store);
    text = records?.getItem(CLIMB_KEY) ?? null;
  } catch {
    return [];
  }
  if (text === null) return [];
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    v = undefined;
  }
  const others = typeof v === 'object' && v !== null ? (v as Record<string, unknown>).others : undefined;
  const all = [v, ...(Array.isArray(others) ? (others as unknown[]) : [])].map(record);
  if (all.includes(undefined)) setAside(records, CLIMB_KEY, text, CLIMB_UNREADABLE);
  return all.filter((r) => r !== undefined);
}

/** The stored rung for `season`, or 1 (the bottom) when nothing is stored for it. */
export function climbRung(season: string, store: Store | undefined = safeLocalStorage()): number {
  return read(store).find((r) => r.season === season)?.rung ?? 1;
}

/** Stores `rung` for `season`, keeping the few seasons written before it. Ignores a non-integer or below-1 rung. */
export function recordClimbRung(season: string, rung: number, store: Store | undefined = safeLocalStorage()): void {
  if (!Number.isInteger(rung) || rung < 1 || season === '') return;
  const others = read(store).filter((r) => r.season !== season).slice(0, SEASONS_KEPT - 1);
  try {
    tester.recordStorage(store)?.setItem(CLIMB_KEY, JSON.stringify(others.length > 0 ? { season, rung, others } : { season, rung }));
  } catch {
    /* storage unavailable: the climb just does not persist */
  }
}
