/** Best Daily Challenge result per UTC date: local only (localStorage, synchronous), default none. Not wired to any menu yet. */
import { safeLocalStorage } from './storage/local-save-store';
const KEY = 'tte.dailyChallengeBest';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export interface DailyResult {
  readonly won: boolean;
  readonly timeSec: number;
}

/** Same check as `dailyChallenge` in src/game/app/daily-challenge.ts (platform is a leaf layer and cannot import app). */
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
function validDate(dateUtc: string): boolean {
  const m = DATE_RE.exec(dateUtc);
  if (!m) return false;
  const month = Number(m[2]);
  const day = Number(m[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

function isResult(v: unknown): v is DailyResult {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return typeof r.won === 'boolean' && typeof r.timeSec === 'number' && Number.isFinite(r.timeSec);
}

function read(store: Store | undefined): Record<string, DailyResult> {
  try {
    const v: unknown = JSON.parse(store?.getItem(KEY) ?? '{}');
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
    const out: Record<string, DailyResult> = {};
    for (const [k, r] of Object.entries(v)) if (isResult(r)) out[k] = { won: r.won, timeSec: r.timeSec };
    return out;
  } catch {
    return {};
  }
}

/** True when `a` is a better result than `b`: a win beats a loss, then the lower time wins. */
function better(a: DailyResult, b: DailyResult): boolean {
  if (a.won !== b.won) return a.won;
  return a.timeSec < b.timeSec;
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
  if (prev && !better(result, prev)) return;
  all[dateUtc] = { won: result.won, timeSec: result.timeSec };
  try {
    store?.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable: the best result just does not persist */
  }
}
