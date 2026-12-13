// Pure env parsing for tools/live-match.ts (no side effects, so tests can import it).
const DEFAULT_BATCHES = 20;
/** TTE_BATCHES: unset gives 20; otherwise digits only and a positive safe integer. undefined means a usage error. */
export function parseBatches(raw: string | undefined): number | undefined {
  if (raw === undefined) return DEFAULT_BATCHES;
  if (!/^[0-9]+$/.test(raw)) return undefined;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : undefined;
}

/** First pass over argv (no env, no network): help wins; any token that is not a `--flag` (positional, `-x`) is bad usage. */
export function classifyArgv(argv: readonly string[]): 'help' | 'bad' | 'ok' {
  if (argv.includes('--help') || argv.includes('-h')) return 'help';
  return argv.every((x) => x.startsWith('--')) ? 'ok' : 'bad';
}
