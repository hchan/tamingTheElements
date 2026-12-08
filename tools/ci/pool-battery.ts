/**
 * Battery floor for pool launches (owner, 2026-11-29): no new builders at or below 20%, even on AC.
 * Read by `pnpm pool:check --claim` (exit 18) and `pnpm pool:check --battery`; the Stop hook mirrors the rule in shell.
 * Non-macOS or an unreadable battery never blocks.
 */
import { execFileSync } from 'node:child_process';
import { currentPlatform } from './platform';

/** Percent at or under which no builder launches. The only copy; tests import it. */
export const BATTERY_FLOOR_PCT = 20;
export const EXIT_BATTERY_LOW = 18;
/** Env override for the measured percent (tests, the Stop hook); empty or non-numeric means unreadable. */
export const FAKE_BATTERY_ENV = 'TTE_POOL_BATTERY';

/** Pure: percent from `pmset -g batt` output, undefined when absent. */
export function parseBatteryPct(out: string): number | undefined {
  const m = /(\d{1,3})%/.exec(out);
  return m ? Number(m[1]) : undefined;
}

/** Measured percent (AC or not), honouring the env override; undefined when unreadable or not macOS. */
export function batteryPct(env: NodeJS.ProcessEnv = process.env, platform: string = currentPlatform()): number | undefined {
  const fake = env[FAKE_BATTERY_ENV];
  if (fake !== undefined && fake !== '') return /^\d+$/.test(fake) ? Number(fake) : undefined;
  if (platform !== 'darwin') return undefined;
  try { return parseBatteryPct(execFileSync('pmset', ['-g', 'batt'], { encoding: 'utf8' })); } catch { return undefined; }
}

export interface BatteryVerdict { pct: number | undefined; low: boolean; line: string }

/** Pure: low only for a readable percent at or under the floor. */
export function batteryVerdict(pct: number | undefined): BatteryVerdict {
  const low = pct !== undefined && pct <= BATTERY_FLOOR_PCT;
  const line = pct === undefined ? 'battery unreadable: not blocking'
    : low ? `battery low: ${String(pct)}% (floor ${String(BATTERY_FLOOR_PCT)}%), no new builders`
    : `battery ok: ${String(pct)}% (floor ${String(BATTERY_FLOOR_PCT)}%)`;
  return { pct, low, line };
}
