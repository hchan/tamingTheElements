/**
 * Opt-in PC offload of the unit gate for `gate:fast` (idea run-unit-gate-on-pc). Default unchanged: nothing here runs unless
 * `gate:fast --pc` or `TTE_GATE_FAST_PC=1` (always) / `=auto` (only when Mac load1 exceeds the core count) is set.
 * It ships the COMMITTED HEAD to the `cpu-short` lane as the same unit job pc-gate uses (kind gate, runs `gate:commit`, a superset
 * of gate:fast), waits, and prints `gate ran on: ...`. Unreachable or not-set-up PC (not a verdict) falls back to the Mac with the
 * reason printed; a PC job that was submitted but not run, timed out or errored exits 93/94/97 with no Mac run (`--mac` forces the Mac); a job that only timed out waiting for the PC exits 95 ("PC busy, nothing was tested"); a red PC result is final. Uncommitted edits are not tested; the caller is told.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { releaseCpuSlotFromEnv } from './cpu-slot-release';
import { newId } from './e2e-route-remote';
import { realPrepare, realQueue, type GateQueue } from './pc-gate';
import { EXIT_PC_BUSY, NOT_RUN_RCS } from './pc-gate-logic';
import { checkPcDown, realDownDeps } from './gate-pc-down';
import { classifyInfraFailure, infraFailureLine } from './infra-failure';
import { redact, remoteAlias } from './redact';
import { sleep as realSleep } from '../sleep';
import { EXIT_GATE_DIRTY_TREE, dirtyTreeLine, readTreeFacts, sameAsMainLine } from './gate-dirty-tree';
import { logCrashes } from './gate-pure';

type Env = Readonly<Record<string, string | undefined>>;
/** gate:fast jobs use their own lane (server cap raw-lane-unit; older servers get cpu-short) so e2e or pc-gate in cpu-short/cpu-full never holds them. */
export const UNIT_LANE = 'cpu-unit' as const;
export const PC_WAIT_MS = 60 * 60_000;
/** Gap between PC status polls: one ssh at a time, none before this has elapsed (was a tight loop, about 3 ssh/s). */
export const PC_POLL_MS = 10_000;
/** Mid-wait PC-down check: at most this often (the check reads a cached probe, a fresh ssh probe only on a cache miss). */
export const PC_DOWN_CHECK_MS = 30_000;

/** Pure switch: `--pc` or env `1` always; env `auto` only above the core count. Default off. */
export function wantPc(argv: readonly string[], env: Env, load1: number, cores: number, remoteConfigured = false, opts: { linked?: boolean } = {}): boolean {
  if (argv.includes('--mac')) return false;
  // Builders send no unit work to the PC (4060 load plan T1): a docs-only diff needs no PC job, and a linked (builder) worktree
  // never submits one; only the main checkout (merge:queue) keeps the PC placement.
  if (env['TTE_GATE_FAST_DOCS_ONLY'] === '1' || opts.linked) return false;
  if (argv.includes('--pc')) return true;
  const v = env['TTE_GATE_FAST_PC'];
  if (v === '0') return false;
  // PC first (owner, 2026-11-29): with a remote configured and no explicit setting, the PC is the default placement.
  return v === '1' || (v === 'auto' && load1 > cores) || (v === undefined && remoteConfigured);
}

/** Result of one git call; the default runner is `spawnSync`, tests inject a failing one. */
export type GitRunner = (repo: string, args: string[]) => { status: number | null; stdout: string; error?: Error };
const realGit: GitRunner = (repo, args) => {
  const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout ?? '', ...(r.error ? { error: r.error } : {}) };
};
/** Trimmed stdout of a git call; throws when git fails to spawn or exits non-zero. */
function gitOut(run: GitRunner, repo: string, args: string[]): string {
  const r = run(repo, args);
  if (r.error || r.status !== 0) throw new Error(`git ${args.join(' ')} failed (${r.error ? r.error.message : `exit ${String(r.status)}`})`);
  return r.stdout.trim();
}

/** True in a linked git worktree (a builder's), false in the main checkout. Throws when git fails. */
export function isLinkedWorktree(repo: string, run: GitRunner = realGit): boolean {
  const q = (flag: string): string => gitOut(run, repo, ['rev-parse', '--path-format=absolute', flag]);
  const dir = q('--git-dir');
  const common = q('--git-common-dir');
  return dir !== '' && common !== '' && resolve(dir) !== resolve(common);
}

/** `git config tte.remote` (or TTE_REMOTE) is set; worktrees share the main checkout's .git/config, so they inherit it. The value is never read out. */
export function remoteConfigured(repo: string, env: Env = process.env): boolean {
  return remoteAlias(env, repo) !== undefined;
}

export interface PcDeps {
  queue: GateQueue;
  prepare: (sha: string, id: string, jobDir: string) => void;
  sha: string;
  dir: string;
  newId: () => string;
  out: (s: string) => void;
  now?: () => number;
  /** Waits between polls (default real timer). */
  sleep?: (ms: number) => Promise<void>;
  /** Called once after the job is submitted, before the wait: gate:fast releases its cpu-slot here (local CPU work is done). */
  beforeWait?: () => void;
  /** Called once the PC is known usable (before prepare/submit): no Mac fallback follows, so gate:fast frees its cpu-slot here. */
  onPcUsable?: () => void;
  /** Mid-wait verdict (gate-pc-down.ts): a down PC ends the wait with the not-run code instead of waiting PC_WAIT_MS. */
  down?: () => Promise<{ code: number; line: string } | undefined>;
  /** Uncommitted watched paths and whether HEAD equals main on a non-main branch (read once, before submit). */
  tree?: () => { dirty: readonly string[]; sameAsMain: boolean };
}

/** After a failed PC job: fetch the log and say so when the cause is infrastructure (best effort, never changes the verdict). */
async function noteInfra(d: PcDeps, rawId: string): Promise<void> {
  try {
    const dest = join(d.dir, 'gate-pc', rawId, 'out');
    await d.queue.fetch(rawId, dest);
    const lg = join(dest, 'output.log');
    const text = existsSync(lg) ? readFileSync(lg, 'utf8') : undefined;
    if (text === undefined) {
      d.out('PC job log tail unavailable: output.log missing after fetch (verdict unchanged)\n');
      return;
    }
    const sig = classifyInfraFailure(text);
    if (sig) d.out(`${infraFailureLine(sig)}\n`);
    d.out(logTailBlock(text));
    // last, so it is the line a reader of a failed builder job ends on; the reason is usually far above the tail
    for (const l of logCrashes(text)) d.out(`${l}\n`);
  } catch (e) {
    // log unavailable: no classification, but say why there is no tail (the verdict is unchanged)
    d.out(`PC job log tail unavailable: fetch failed: ${(e instanceof Error ? e.message : String(e)).split('\n')[0] ?? ''}\n`);
  }
}

export const LOG_TAIL_LINES = 40;

/** Last LOG_TAIL_LINES lines of a fetched job log, framed. The caller's `out` redacts host, IP and token. */
function logTailBlock(text: string, n = LOG_TAIL_LINES): string {
  const lines = text.replace(/\n+$/, '').split('\n');
  return `--- last ${String(Math.min(n, lines.length))} lines of the PC job log ---\n${lines.slice(-n).join('\n')}\n--- end of PC job log ---\n`;
}

export const EXIT_PC_NOT_RUN = 94;

/** Exit code when a reachable PC job did not run (owner, 2026-11-29: PC busy is fine, never fall back to the Mac). A reported not-run code stays as is; a timeout or error maps to 94. */
export function pcNotRunExit(rc?: number): number {
  return rc !== undefined && NOT_RUN_RCS.includes(rc) ? rc : EXIT_PC_NOT_RUN;
}

/** Exit code of the PC run, or undefined only when the PC is unusable up front (caller falls back to the Mac). Once submitted, not-run, timeout and errors stop with a not-run code. Never reruns a red. */
export async function runOnPc(d: PcDeps): Promise<number | undefined> {
  const fall = (why: string): undefined => {
    d.out(`gate ran on: Mac (fallback: ${why})\n`);
    return undefined;
  };
  const stop = (why: string, rc?: number): number => {
    d.out(`gate not run on the PC (${why}); no Mac fallback, pass --mac to run it on the Mac\n`);
    return pcNotRunExit(rc);
  };
  const tree = d.tree?.();
  if (tree && tree.dirty.length > 0) {
    d.out(`${dirtyTreeLine(d.sha)}\n`);
    return EXIT_GATE_DIRTY_TREE;
  }
  if (tree?.sameAsMain) d.out(`${sameAsMainLine(d.sha)}\n`);
  try {
    if (!(await d.queue.ready())) return fall('PC or job server not usable');
    d.onPcUsable?.();
    const id = d.newId();
    const jobDir = join(d.dir, 'gate-pc', id, 'job');
    mkdirSync(jobDir, { recursive: true });
    let rawId: string;
    try {
      d.prepare(d.sha, id, jobDir);
      rawId = await d.queue.submit(id, jobDir);
    } finally {
      rmSync(jobDir, { recursive: true, force: true });
    }
    d.out(`gate: submitted ${rawId} for ${d.sha.slice(0, 7)} (gate:commit of committed HEAD; uncommitted edits are not tested)\n`);
    d.beforeWait?.();
    const now = d.now ?? Date.now;
    const sleep = d.sleep ?? realSleep;
    const t0 = now();
    let lastDown = t0;
    for (;;) {
      const rc = await d.queue.poll(rawId);
      if (rc !== undefined) {
        if (NOT_RUN_RCS.includes(rc)) return stop(`job not run, exit ${String(rc)}`, rc);
        if (rc === EXIT_PC_BUSY) {
          await noteInfra(d, rawId); // the log tail names what was waited for
          d.out(`gate not run on the PC (PC busy, nothing was tested; job ${rawId} gave up waiting, exit ${String(rc)}); not a red test, rerun later, no Mac fallback\n`);
          return rc;
        }
        d.out(`gate ran on: PC (job ${rawId}, cpu-short lane) -> exit ${String(rc)}\n`);
        if (rc !== 0) await noteInfra(d, rawId);
        // rc 124 (hard timeout) stays 124: not a verdict about the code, check:builder --pc-only may requeue it (rc124-requeue.ts).
        return rc === 0 ? 0 : rc === 124 ? 124 : 1;
      }
      if (d.down && now() - lastDown >= PC_DOWN_CHECK_MS) {
        lastDown = now();
        const down = await d.down().catch(() => undefined);
        if (down) {
          await d.queue.cancel(rawId, "gate-pc: PC went down").catch(() => undefined);
          return stop(`${down.line}; job ${rawId} cancelled`);
        }
      }
      if (now() - t0 > PC_WAIT_MS) {
        await d.queue.cancel(rawId, `gate-pc: job over ${String(PC_WAIT_MS / 60_000)} min`).catch(() => undefined);
        return stop(`job over ${String(PC_WAIT_MS / 60_000)} min, cancelled`);
      }
      await sleep(PC_POLL_MS);
    }
  } catch (e) {
    return stop(redact(e instanceof Error ? e.message : String(e)));
  }
}

export function realPcDeps(repo: string, env: Env = process.env, run: GitRunner = realGit): PcDeps {
  const sha = gitOut(run, repo, ['rev-parse', 'HEAD']);
  if (sha === '') throw new Error('git rev-parse HEAD returned an empty sha');
  return {
    queue: realQueue(env, repo, UNIT_LANE), prepare: realPrepare(repo), sha, dir: join(repo, '.scratch'), newId: () => newId('unit'),
    out: (s) => process.stdout.write(redact(s)),
    tree: () => readTreeFacts(repo),
    beforeWait: () => { releaseCpuSlotFromEnv(env); },
    onPcUsable: () => { releaseCpuSlotFromEnv(env); },
    down: () => { const dd = realDownDeps(repo, env); return dd ? checkPcDown(dd) : Promise.resolve(undefined); },
  };
}
export const repoRoot = (): string => resolve(import.meta.dirname, '../..');
