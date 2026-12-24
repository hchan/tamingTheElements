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

/** Records a result (kept as the best only when better) and returns the line for the fight just played. */
export function saveDailyResult(dateUtc: string, result: DailyResult, store?: Store): string | undefined {
  if (dailyBestLine(dateUtc, store) === undefined) return undefined;
  recordDailyResult(dateUtc, result, store);
  return dailyShareLine(dailyChallenge(dateUtc).label, result);
}

/** What to say under the line of the fight just played when it is not the stored best. */
export function dailyResultNote(dateUtc: string, line: string | undefined, store?: Store): string | undefined {
  const best = dailyBestLine(dateUtc, store);
  if (best === undefined || best === line) return undefined;
  return best === 'No result yet today.' ? 'Not saved: this browser blocks storage.' : 'Your best today is still the one above.';
}
