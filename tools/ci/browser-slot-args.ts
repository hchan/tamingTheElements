/** Pure argument and env parsing for browser-slot.ts (re-exported there). */

type Env = Readonly<Record<string, string | undefined>>;

/**
 * The command after the first `--` (or all args when there is none). Further bare `--` tokens are dropped: pnpm
 * forwards the `--` of `pnpm e2e -- --list` literally, and Playwright would then read `--list` as a test filter
 * and run the whole suite.
 */
export function parseCommand(argv: readonly string[]): string[] {
  const i = argv.indexOf('--');
  const cmd = i < 0 ? [...argv] : argv.slice(i + 1);
  return cmd.filter((a, j) => j === 0 || a !== '--');
}

/** Headed/UI/debug modes need a display and pile up on a busy machine; refuse unless TTE_ALLOW_HEADED=1. */
export function headedFlag(cmd: readonly string[], env: Env = process.env): string | undefined {
  if (env['TTE_ALLOW_HEADED'] === '1') return undefined;
  return cmd.find((a) => a === '--headed' || a === '--ui' || a === '--debug' || a.startsWith('--ui-') || a.startsWith('--headed='));
}

/** Largest delay setTimeout honours (above it the timer fires at once). */
const MAX_TIMER_MS = 2147483647;

/** Parse an env millisecond value: digits only, 1..2147483647; anything else (NaN, empty, `1e3`, `0x10`, ' 5', negative) falls back. */
export function positiveMs(raw: string | undefined, fallback: number): number {
  if (raw === undefined || !/^[0-9]+$/.test(raw)) return fallback;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 && n <= MAX_TIMER_MS ? n : fallback;
}
