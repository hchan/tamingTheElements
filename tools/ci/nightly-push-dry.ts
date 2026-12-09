/**
 * `pnpm nightly:push --dry-run`: run the real 02:00 push decision (`pushCleanNight` for a clean status, else `pushLastGreen`, the same
 * choice collect-and-fix makes) by day, and print the verdict plus the exact push command it WOULD run. Nothing real happens:
 * - the status files are copied to `.scratch/nightly-push-dry/` and the copy is used as statusDir (the real files are never written);
 * - every `git push` argv is rewritten to `git push --dry-run <same args>` (`dryPushArgs`; a real push argv is never built);
 * - `gh` (Pages dispatch), the nightly worktree and `gate:commit` are stubbed (not run); `git fetch` and the read-only git queries are real;
 * - the stubs are an ALLOW list (`REAL_GIT_ALLOW`); `GIT_DIR` and friends are stripped from the env;
 * - without `--dry-run` it refuses (exit 2). The fix loop (red nights) is not run.
 * - `--source legacy|ledger|compare` (default: the env decides, i.e. compare): legacy sets TTE_PUSH_READ_LEGACY=1 and ledger sets
 *   TTE_PUSH_READ_LEDGER=1 (picks and PC blockers from the run ledger only) in the deps env of this dry run only (never process.env); compare clears both.
 * - `--compare-sources`: one quiet dry run per source (legacy, compare), one line per source with the pick, and `push source disagree` if they differ.
 * Status reason line: the blockers are printed as the push status states them; once idea nightly-status-reason-on-early-exit lands, print
 * `pushReason` here (hook: `reasonLines`). Tests: tests/repo/nightly-push-dry.test.ts.
 */
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { steppedClock } from './pusher';
import { join } from 'node:path';
import { readStatus } from './nightly-e2e';
import { LEDGER_FILE } from './pc-run-ledger';
import { RUNS_FILE } from './run-ledger';
import { readFixStatus, realDeps } from './nightly-fix';
import { statusUsable } from './nightly-fix-logic';
import type { FixDeps, FixRun } from './nightly-fix-types';
import { GIT_REDIRECT_ENV, NIGHTLY_WT_REL, nightVerdict, pushCleanNight, pushLastGreen, pushRoute, pushStatusPath, readPushStatus, type PushStatus } from './nightly-push';

export const DRY_DIR_REL = join('.scratch', 'nightly-push-dry');
const COPIED = ['nightly-status.json', 'nightly-history.jsonl', 'nightly-precheck.json', 'nightly-fix-status.json', 'pc-gate-status.json', 'nightly-case-a-rerun.json', LEDGER_FILE, RUNS_FILE];

/** The only push argv the dry run may build: `git push --dry-run ...`. Throws on anything else (no leading option, no -n, no --no-dry-run, no second --dry-run). */
export function dryPushArgs(args: readonly string[]): string[] {
  if (args[0] !== 'push') throw new Error('dryPushArgs: not a plain `git push` (leading option or other command)');
  const rest = args.slice(1);
  if (rest.some((a) => a === '--no-dry-run' || a === '-n' || a === '--dry-run' || /^-[a-z]*n[a-z]*$/.test(a))) throw new Error('dryPushArgs: refusing a dry-run flag in the incoming argv');
  return ['push', '--dry-run', ...rest];
}

/** git subcommands that read (or only fetch refs) and may reach the real runner; everything else is stubbed or throws. */
export const REAL_GIT_ALLOW: readonly string[] = ['fetch', 'merge-base', 'rev-parse', 'rev-list', 'remote get-url', 'diff'];
export { GIT_REDIRECT_ENV };
const allowedGit = (args: readonly string[]): boolean => REAL_GIT_ALLOW.some((p) => args.join(' ') === p || args.join(' ').startsWith(`${p} `));

export interface DryRun {
  readonly deps: FixDeps;
  /** What the real job would have run (the push argv before the rewrite, space-joined) and each stubbed command. */
  readonly wouldRun: string[];
  readonly stubbed: string[];
  /** argv of every push actually executed (all contain --dry-run). */
  readonly executed: string[][];
}

/** Wrap `real` so nothing mutates: statusDir is `dryDir`, pushes become `--dry-run`, expensive or outward steps are stubbed. */
export function dryDeps(real: FixDeps, dryDir: string): DryRun {
  const wouldRun: string[] = [];
  const stubbed: string[] = [];
  const executed: string[][] = [];
  const wt = join(real.repo, NIGHTLY_WT_REL);
  const run: FixDeps['run'] = (cmd, args, cwd, env, timeoutMs): FixRun => {
    const line = `${cmd} ${args.join(' ')}`;
    const clean = Object.fromEntries(Object.entries(env).filter(([k]) => !GIT_REDIRECT_ENV.test(k)));
    // Any argv with `push` after git (even behind `-c x=y`) is a push: only the rewritten --dry-run form may run.
    if (cmd === 'git' && args.includes('push')) {
      wouldRun.push(line);
      const a = dryPushArgs(args);
      executed.push(a);
      return real.run('git', a, cwd, clean, timeoutMs);
    }
    // The push lease dir derives from the git common dir: answer nothing so it falls back to the dry statusDir, never the real tte-locks.
    if (cmd === 'git' && args.includes('--git-common-dir') && cwd !== wt) { stubbed.push(line); return { code: 1, stdout: '', stderr: '' }; }
    // Allow list: only read-only git (and fetch) reaches the real runner; gh, gate:commit, worktrees, installs and the rest are stubbed.
    if (cmd === 'git' && cwd !== wt && allowedGit(args)) return real.run(cmd, args, cwd, clean, timeoutMs);
    stubbed.push(line);
    return { code: 0, stdout: '', stderr: '' };
  };
  return { deps: { ...real, statusDir: dryDir, run }, wouldRun, stubbed, executed };
}

/** Pure: the report lines for a finished dry run. `pushReason` hook: see the file header. */
export function reasonLines(s: PushStatus | undefined, wouldRun: readonly string[]): string[] {
  if (!s) return ['DRY RUN verdict: no push status written (nothing to push, or no usable run)'];
  const cmd = wouldRun[0];
  if (s.pushed && cmd) return [`DRY RUN verdict: WOULD PUSH ${(s.pushedSha ?? s.sha).slice(0, 7)} (${s.verdict} run ${s.sha.slice(0, 7)}) (gate:commit not run; assumed to pass)`, `DRY RUN command: ${cmd}`];
  return [`DRY RUN verdict: WOULD NOT PUSH (${s.verdict} run ${s.sha.slice(0, 7)})`, ...(s.blockers.length ? s.blockers : [s.reason]).map((b) => `  reason: ${b}`)];
}

/** `assumeFresh` (flag `--assume-fresh`): treat a stale status as tonight's run, to see the clean path by day. */
export type DrySource = 'legacy' | 'ledger' | 'compare';

/** The deps env for a source: legacy forces TTE_PUSH_READ_LEGACY=1, ledger forces TTE_PUSH_READ_LEDGER=1, compare clears both. Returns a copy; process.env is never touched. */
export function envForSource(env: FixDeps['env'], source: DrySource | undefined): FixDeps['env'] {
  if (!source) return env;
  const { TTE_PUSH_READ_LEGACY: _a, TTE_PUSH_READ_LEDGER: _b, ...rest } = env;
  return source === 'legacy' ? { ...rest, TTE_PUSH_READ_LEGACY: '1' } : source === 'ledger' ? { ...rest, TTE_PUSH_READ_LEDGER: '1' } : rest;
}

export function dryPush(real: FixDeps, assumeFresh = false, source?: DrySource): number {
  return dryPushStatus(real, assumeFresh, source).code;
}

/** One line per source: the pick as `<verdict> <sha7> pushed yes|no`. */
export const pickLine = (source: string, s: PushStatus | undefined): string =>
  `DRY RUN source ${source}: ${s ? `${s.verdict} ${(s.pushedSha ?? s.sha).slice(0, 7)} pushed ${s.pushed ? 'yes' : 'no'}` : 'none - pushed no'}`;

/** Quiet dry run per source; prints one pick line each and the disagree line when the picks differ. */
export function compareSources(real: FixDeps, assumeFresh: boolean): number {
  const picks: string[] = [];
  for (const src of ['legacy', 'compare'] as const) {
    const r = dryPushStatus({ ...real, out: () => undefined }, assumeFresh, src);
    const line = pickLine(src, r.status);
    real.out(`${line}\n`);
    picks.push(line.replace(/^DRY RUN source \w+: /, ''));
  }
  if (picks[0] !== picks[1]) real.out(`push source disagree: legacy ${picks[0]} vs compare ${picks[1]}\n`);
  return 0;
}

export function dryPushStatus(real0: FixDeps, assumeFresh = false, source?: DrySource): { code: number; status: PushStatus | undefined } {
  const real: FixDeps = source ? { ...real0, env: envForSource(real0.env, source) } : real0;
  const dryDir = join(real.repo, DRY_DIR_REL);
  rmSync(dryDir, { recursive: true, force: true });
  mkdirSync(dryDir, { recursive: true });
  for (const f of COPIED) if (existsSync(join(real.statusDir, f))) copyFileSync(join(real.statusDir, f), join(dryDir, f));
  const realNow = real.now();
  // The job starts at 02:00 (hard stop 07:00): pin the clock there so a daytime or late-evening dry run does not trip the hard stop.
  const sim = new Date(realNow);
  sim.setHours(2, 0, 0, 0);
  // Lines from the real decision code ("pushed main", "Pages build dispatched") are indented and tagged so none reads as a real action.
  const outDry = (t: string): void => real.out(t.startsWith('DRY RUN') || t.startsWith('  reason') ? t : t.replace(/^/gm, '[job] ').replace(/\[job\] $/, ''));
  const clock = steppedClock(sim);
  const pinned: FixDeps & { sleepSync: (ms: number) => void } = { ...real, now: clock.now, sleepSync: clock.sleepSync, out: outDry };
  const dry = dryDeps(pinned, dryDir);
  const d = dry.deps;
  const start = sim.getTime();
  const st = readStatus(dryDir);
  if (!st) {
    d.out('DRY RUN verdict: no nightly status found; nothing to decide\n');
    return { code: 0, status: undefined };
  }
  const v = nightVerdict(st);
  const usable = statusUsable(st, realNow.getTime());
  d.out(`DRY RUN: status ${st.sha.slice(0, 7)} verdict ${v}${usable ? '' : ' (stale: the real job would not push it as tonight\'s run; pass --assume-fresh to see the clean path)'}\n`);
  const route = pushRoute({ st, usable: usable || assumeFresh, fx: readFixStatus(dryDir) });
  if (route === 'clean') pushCleanNight(d, st, start);
  else if (route === 'second-chance') {
    d.out('DRY RUN: new reds or no run: the real job runs the fix loop first (skipped here), then the second chance below\n');
    if (!pushLastGreen(d, st.sha, start)) d.out('DRY RUN: second chance found no sha to push\n');
  } else d.out('DRY RUN: no push route\n');
  let s: PushStatus | undefined;
  if (existsSync(pushStatusPath(dryDir))) s = readPushStatus(dryDir);
  for (const l of reasonLines(s, dry.wouldRun)) d.out(`${l}\n`);
  if (dry.stubbed.length) d.out(`DRY RUN stubbed (not run): ${dry.stubbed.join(' | ')}\n`);
  if (dry.executed.length) d.out(`DRY RUN executed: git ${dry.executed.map((a) => a.join(' ')).join(' | git ')}\n`);
  return { code: 0, status: s };
}

export function main(argv: readonly string[], real: FixDeps): number {
  if (!argv.includes('--dry-run')) {
    real.err('nightly:push: only --dry-run is supported (the real push is the 02:00 job); usage: --dry-run [--assume-fresh] [--source legacy|ledger|compare | --compare-sources]\n');
    return 2;
  }
  const fresh = argv.includes('--assume-fresh');
  if (argv.includes('--compare-sources')) return compareSources(real, fresh);
  const i = argv.indexOf('--source');
  const src = i >= 0 ? argv[i + 1] : undefined;
  if (i >= 0 && src !== 'legacy' && src !== 'ledger' && src !== 'compare') {
    real.err('nightly:push: --source takes legacy, ledger or compare\n');
    return 2;
  }
  return dryPush(real, fresh, src as DrySource | undefined);
}

if (process.argv[1]?.endsWith('nightly-push-dry.ts')) {
  const d = realDeps();
  process.exit(existsSync(d.repo) ? main(process.argv.slice(2), d) : 2);
}
