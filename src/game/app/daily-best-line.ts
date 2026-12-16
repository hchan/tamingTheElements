/** Best Daily Challenge result as a share line. Glue over daily-challenge and the local record; used by the Arcade versus screen. */
import { dailyBest, recordDailyResult, type DailyResult } from '../platform/daily-challenge-record';
import { dailyChallenge, dailyShareLine } from './daily-challenge';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Share line for the best result of a UTC date, "No result yet today." when none, undefined on a bad date. */
export function dailyBestLine(dateUtc: string, store?: Store): string | undefined {
  let label: string;
  try {
    label = dailyChallenge(dateUtc).label;
  } catch {
    return undefined;
  }
  const best = dailyBest(dateUtc, store);
  return best ? dailyShareLine(label, best) : 'No result yet today.';
}

/** Records a result (kept only when better) and returns the new best line. */
export function saveDailyResult(dateUtc: string, result: DailyResult, store?: Store): string | undefined {
  recordDailyResult(dateUtc, result, store);
  return dailyBestLine(dateUtc, store);
}
