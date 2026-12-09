import { execFileSync } from 'node:child_process';

/** Runs `date +%H%M` and returns its stdout; injectable for tests. */
export type DateRunner = () => string;

const osDate: DateRunner = () => execFileSync('date', ['+%H%M'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 });

/**
 * Minutes since local midnight by the OS clock. Node's bundled ICU can disagree with the OS tz data
 * (Vancouver UTC-8 vs UTC-7, 2026-12-01), so `Date#getHours` ran 1 h behind launchd. Falls back to
 * `getHours()*60+getMinutes()` when the command fails or prints anything but 4 digits.
 */
export function osLocalMinutes(run: DateRunner = osDate, fallback: Date = new Date()): number {
  try {
    const m = /^(\d{2})(\d{2})$/.exec(run().trim());
    if (m) {
      const h = Number(m[1]);
      const mi = Number(m[2]);
      if (h < 24 && mi < 60) return h * 60 + mi;
    }
  } catch { /* fall through */ }
  return fallback.getHours() * 60 + fallback.getMinutes();
}
