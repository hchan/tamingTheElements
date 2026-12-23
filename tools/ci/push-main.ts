/**
 * Manual push CLI (re-architecture slice 5e): `pnpm push:main <tested-sha>` puts one tested commit on origin/main through the single
 * pusher `pushToMain` (tools/ci/pusher.ts: shared `push-main` lease, ancestor re-check, plain fast-forward, never forced).
 * It refuses a checkout that is not a clean `main`, takes the sha explicitly (full or abbreviated, resolved by git rev-parse; no default, so untested HEAD is never pushed
 * by accident), prints one outcome line `push:main <kind> lease=<held|bypassed|none>: <reason>` and exits per kind:
 *   0 pushed or already-on-origin, 2 usage or bad sha, 3 not a clean main checkout, 4 blocked, 5 lease-held, 6 push-failed.
 * Tags and the Pages dispatch stay with the caller (skill push-to-main-and-deploy-if-green). Tests: tests/repo/push-main.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { sleep } from '../sleep';
import { defaultEvidencePath } from './evidence';
import { pushLeaseDirFor, pushToMain, type PushKind, type PusherDeps } from './pusher';

export const EXIT_BY_KIND: Readonly<Record<PushKind, number>> = { pushed: 0, 'already-on-origin': 0, blocked: 4, 'lease-held': 5, 'push-failed': 6 };
export const EXIT_USAGE = 2;
export const EXIT_NOT_CLEAN_MAIN = 3;
export const MANUAL_WHY = 'manual push:main';
/** The pusher waits for the lease at most 12 min itself; this is only the outer ceiling. */
export const MANUAL_HARD_STOP_MS = 15 * 60_000;

export interface Parsed { sha?: string; error?: string }

const FULL_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/** Exactly one argument: a full sha, or any commit-ish that runCli resolves with `git rev-parse` (never an option). */
export function parseArgs(argv: readonly string[]): Parsed {
  if (argv.length !== 1) return { error: 'usage: push:main <tested-sha> (full or abbreviated sha)' };
  const sha = argv[0] ?? '';
  if (sha === '' || sha.startsWith('-')) return { error: `refusing "${sha}": not a commit-ish` };
  return { sha };
}

type Run = PusherDeps['run'];

/** Returns a refusal reason, or undefined when the checkout is a clean `main`. */
export function checkoutProblem(run: Run, repo: string, env: PusherDeps['env']): string | undefined {
  const br = run('git', ['symbolic-ref', '--short', 'HEAD'], repo, env);
  if (br.code !== 0 || br.stdout.trim() !== 'main') return `not on main (on "${br.stdout.trim() || 'detached HEAD'}")`;
  const st = run('git', ['status', '--porcelain'], repo, env);
  if (st.code !== 0) return 'git status failed';
  if (st.stdout.trim() !== '') return 'working tree is dirty';
  return undefined;
}

export interface CliResult { code: number; line: string }

/** Full shas pass through; anything else must resolve (unambiguously) to one commit, else a refusal reason. */
export function resolveSha(run: Run, repo: string, env: PusherDeps['env'], x: string): { sha?: string; error?: string } {
  if (FULL_SHA.test(x)) return { sha: x };
  const r = run('git', ['rev-parse', '--verify', '--quiet', `${x}^{commit}`], repo, env);
  const out = r.stdout.trim();
  if (r.code !== 0 || !FULL_SHA.test(out)) return { error: `refusing "${x}": unknown or ambiguous commit` };
  return { sha: out };
}

export async function runCli(argv: readonly string[], d: PusherDeps): Promise<CliResult> {
  const p = parseArgs(argv);
  if (p.error || !p.sha) return { code: EXIT_USAGE, line: `push:main: ${p.error ?? 'usage'}` };
  const rs = resolveSha(d.run, d.repo, d.env, p.sha);
  if (rs.error || !rs.sha) return { code: EXIT_USAGE, line: `push:main: ${rs.error ?? 'usage'}` };
  p.sha = rs.sha;
  const bad = checkoutProblem(d.run, d.repo, d.env);
  if (bad) return { code: EXIT_NOT_CLEAN_MAIN, line: `push:main refused: ${bad}` };
  const o = await pushToMain(d, p.sha, MANUAL_WHY);
  return { code: EXIT_BY_KIND[o.kind], line: `push:main ${o.kind} lease=${o.lease}: ${o.reason}` };
}

/** Shadow evidence by default: a manual push also writes evidence-shadow.jsonl rows and is never blocked by the ledger. `TTE_BIND_EVIDENCE=1` opts in to binding (a refusing ledger blocks the push), the same opt-in as nightly-fix-land.ts. */
export function realDeps(): PusherDeps {
  const run: Run = (cmd, args, cwd, env, timeoutMs) => {
    const r = spawnSync(cmd, [...args], { cwd, env: env as NodeJS.ProcessEnv, encoding: 'utf8', timeout: timeoutMs });
    return { code: r.status ?? 1, stdout: r.stdout, stderr: r.stderr };
  };
  const repo = process.cwd();
  const common = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], repo, process.env).stdout.trim();
  const now = (): number => Date.now();
  return {
    env: process.env, repo, leaseDir: pushLeaseDirFor(common, join(repo, '.git')), run, now,
    sleep, hardStopMs: now() + MANUAL_HARD_STOP_MS,
    bindEvidence: process.env.TTE_BIND_EVIDENCE === '1',
    evidencePath: defaultEvidencePath(common !== '' ? common : join(repo, '.git')),
    out: (s) => process.stdout.write(s),
  };
}

if (process.argv[1]?.endsWith('push-main.ts')) {
  void runCli(process.argv.slice(2), realDeps()).then((r) => {
    console.log(r.line);
    process.exit(r.code);
  });
}
