/** Daily challenge seed helper. Pure: integer math only, no Date, no Math.random. Used by the Arcade versus daily pick. */
import { isDailyDate } from '../platform/daily-challenge-record';

interface DailyChallenge {
  readonly seed: number;
  readonly label: string;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** FNV-1a 32-bit hash of a string's UTF-16 code units (ASCII here). */
export function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i) & 0xff;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Seed and label for a UTC date `YYYY-MM-DD`; identical on every machine. Throws on a malformed date. */
export function dailyChallenge(dateUtc: string): DailyChallenge {
  if (!DATE_RE.test(dateUtc)) throw new Error(`dailyChallenge: bad date "${dateUtc}", want YYYY-MM-DD`);
  if (!isDailyDate(dateUtc)) {
    throw new Error(`dailyChallenge: bad date "${dateUtc}", month or day out of range`);
  }
  return { seed: fnv1a(dateUtc), label: `Daily Challenge ${dateUtc}` };
}

/** Shareable one-line result text. */
export function dailyShareLine(label: string, result: { won: boolean; timeSec: number }): string {
  const outcome = result.won ? 'Victory' : 'Defeat';
  return `${label}: ${outcome} in ${String(Math.round(result.timeSec))}s`;
}
