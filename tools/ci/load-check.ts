/** `pnpm load:check [--cap 14]`: prints the 1-min load average against a cap (default: CPU core count); exit 1 when above, 2 on a bad --cap. */
import { cpus, loadavg } from 'node:os';
import { flagValue } from './flag-arg';

export interface LoadVerdict { load: number; cap: number; ok: boolean; error?: string }
/** Cap = `--cap` (plain positive decimal only) when given, else the core count (14 when os reports no cpus). A bad value sets `error` and `ok: false`. */
export function loadVerdict(load1: number, argv: readonly string[], cores: number): LoadVerdict {
  const fallback = cores > 0 ? cores : 14;
  const given = flagValue(argv, '--cap');
  if (given === undefined) {
    if (argv.some((a) => a === '--cap' || a.startsWith('--cap='))) return { load: load1, cap: fallback, ok: false, error: '--cap needs a value' };
    return { load: load1, cap: fallback, ok: load1 <= fallback };
  }
  if (!/^\d+(\.\d+)?$/.test(given) || Number(given) <= 0) {
    return { load: load1, cap: fallback, ok: false, error: `--cap must be a positive decimal, got "${given}"` };
  }
  const cap = Number(given);
  return { load: load1, cap, ok: load1 <= cap };
}

if (process.argv[1]?.endsWith('load-check.ts')) {
  const v = loadVerdict(loadavg()[0] ?? 0, process.argv.slice(2), cpus().length);
  if (v.error) {
    console.error(v.error);
    process.exit(2);
  }
  console.log(`load ${v.load.toFixed(2)} vs cap ${v.cap}: ${v.ok ? 'ok' : 'above cap (limit builders to 2-3)'}`);
  process.exit(v.ok ? 0 : 1);
}
