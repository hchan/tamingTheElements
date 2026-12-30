/** Best Daily Challenge result per UTC date: local only (localStorage, synchronous), default none. Read and written through daily-best-line. */
import { safeLocalStorage } from './storage/local-save-store';
import { DAILY_UNREADABLE, setAside } from './storage/set-aside';
import { tester } from './tester/session';
export const DAILY_KEY = 'tte.dailyChallengeBest';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export interface DailyResult {
  readonly won: boolean;
  readonly timeSec: number;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** True for a real Gregorian calendar date `YYYY-MM-DD` (integer math only, no Date). */
export function isDailyDate(dateUtc: string): boolean {
  const m = DATE_RE.exec(dateUtc);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return day <= (month === 2 && leap ? 29 : (MONTH_DAYS[month - 1] ?? 0));
}

const validDate = isDailyDate;

function isResult(v: unknown): v is DailyResult {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return typeof r.won === 'boolean' && typeof r.timeSec === 'number' && Number.isFinite(r.timeSec) && r.timeSec >= 0;
}

function read(store: Store | undefined): Record<string, DailyResult> {
  let records: Store | undefined;
  let text: string | null;
  try {
    records = tester.recordStorage(store);
    text = records?.getItem(DAILY_KEY) ?? null;
  } catch {
    return {};
  }
  if (text === null) return {};
  const out: Record<string, DailyResult> = {};
  let damaged = true;
  try {
    const v: unknown = JSON.parse(text);
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      damaged = false;
      for (const [k, r] of Object.entries(v)) {
        if (isResult(r)) out[k] = { won: r.won, timeSec: r.timeSec };
        else damaged = true;
      }
    }
  } catch {
    // not JSON
  }
  if (damaged) setAside(records, DAILY_KEY, text, DAILY_UNREADABLE);
  return out;
}

/**
 * True when `a` is a better result than `b`: a win beats any defeat, a quicker win beats a slower one, and a defeat that
 * lasted longer beats a quicker one (only the outcome and the time are stored, not the damage dealt).
 */
export function beatsDaily(a: DailyResult, b: DailyResult): boolean {
  if (a.won !== b.won) return a.won;
  return a.won ? a.timeSec < b.timeSec : a.timeSec > b.timeSec;
}

export function dailyBest(dateUtc: string, store: Store | undefined = safeLocalStorage()): DailyResult | undefined {
  if (!validDate(dateUtc)) return undefined;
  return read(store)[dateUtc];
}

export function recordDailyResult(
  dateUtc: string,
  result: DailyResult,
  store: Store | undefined = safeLocalStorage(),
): void {
  if (!validDate(dateUtc) || !isResult(result)) return;
  const all = read(store);
  const prev = all[dateUtc];
  if (prev && !beatsDaily(result, prev)) return;
  all[dateUtc] = { won: result.won, timeSec: result.timeSec };
  try {
    tester.recordStorage(store)?.setItem(DAILY_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable: the best result just does not persist */
  }
}
