/**
 * `pnpm balance:compare -- <balance.ts args>`: routes a long balance run to the 4060 (balance:pc) and keeps a short one on the Mac.
 * Long = `--seeds` >= LONG_SEEDS, `--seeds-2v2` or `--seeds-3v3` (a team sweep), `--team-size 2` or `3`, or `--ruleset arcade` at its own 64 seeds. PC runs are
 * split into jobs (`--chunk-seeds auto`), since one job of 64 seeds is over the lane's limit. A 4-seed PC run was slower than the Mac (queueing),
 * so short runs stay local. `--local` / TTE_BALANCE_LOCAL=1 force the Mac; `--pc` forces the PC (no fallback). When the PC cannot run
 * (balance:pc exit 90 dirty tree or 94 not usable) an auto-routed run falls back to the Mac: balance is not e2e. Placement row:
 * `balance:compare-long` in tools/ci/offload-routes.json.
 */
import { spawnSync } from 'node:child_process';
import { flagValue, intFlagValue, usageExit } from './flag-arg';

export const LONG_SEEDS = 32;
export type BalanceRoute = 'pc' | 'mac';

/** Pure: where a balance run goes. Force flags win. */
export function balanceRoute(argv: readonly string[], env: Readonly<Record<string, string | undefined>> = {}): BalanceRoute {
  if (argv.includes('--local') || env.TTE_BALANCE_LOCAL === '1') return 'mac';
  if (argv.includes('--pc')) return 'pc';
  if (intFlagValue(argv, '--seeds') >= LONG_SEEDS) return 'pc';
  if (flagValue(argv, '--seeds-2v2') !== undefined || flagValue(argv, '--team-size') === '2') return 'pc';
  if (flagValue(argv, '--seeds-3v3') !== undefined || flagValue(argv, '--team-size') === '3') return 'pc';
  if (flagValue(argv, '--ruleset') === 'arcade' && flagValue(argv, '--seeds') === undefined) return 'pc';
  return 'mac';
}

/** Pure: balance.ts args (route flags and the bare `--` removed). */
export function stripRouteFlags(argv: readonly string[]): string[] {
  return argv.filter((a) => a !== '--local' && a !== '--pc' && a !== '--');
}

/** Pure: balance:pc args of a routed run. */
export function pcArgs(args: readonly string[]): string[] {
  return [...args, '--chunk-seeds', 'auto'];
}

/** Pure: exit codes of balance:pc after which an auto-routed run reruns on the Mac. */
export function fallsBackToMac(rc: number): boolean {
  return rc === 90 || rc === 94;
}

function run(script: string, args: readonly string[]): number {
  const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', script, ...args], { stdio: 'inherit', timeout: 10_800_000 });
  return r.status ?? 1;
}

export const BALANCE_ROUTE_USAGE = 'usage: balance:compare -- [--local|--pc] [balance.ts args: --ruleset --team-size --seeds-2v2 --seeds-3v3 --roster --ai-level --seed --seeds --tolerance --baseline --out --record --allow-seed-mismatch]';
const BOOL = ['--local', '--pc', '--record', '--allow-seed-mismatch'] as const;
const VALUED = ['--ruleset', '--team-size', '--seeds-2v2', '--seeds-3v3', '--roster', '--ai-level', '--seed', '--seeds', '--tolerance', '--baseline', '--out'] as const;

export function main(argv: readonly string[] = process.argv.slice(2)): number {
  const bad = usageExit(argv, BALANCE_ROUTE_USAGE, BOOL, VALUED);
  if (bad) return bad;
  const args = stripRouteFlags(argv);
  if (balanceRoute(argv, process.env) === 'mac') return run('tools/sim/balance.ts', args);
  const rc = run('tools/ci/balance-pc.ts', pcArgs(args));
  if (!fallsBackToMac(rc) || argv.includes('--pc')) return rc;
  process.stdout.write(`balance:compare: PC did not run (exit ${String(rc)}); running on the Mac\n`);
  return run('tools/sim/balance.ts', args);
}

if (process.argv[1]?.endsWith('balance-route.ts')) process.exit(main());
