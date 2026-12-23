/**
 * Nightly watcher: collect the night's full run when the PC job ENDS, not only at 02:00.
 *   nightly-watch.ts watch   if the status is `pending`, block on `pnpm gpu:wait <raw id>` (polls the job over ssh every few
 *                            seconds; a long block is only a loop, so a Mac sleep freezes it and it resumes on wake; exit 94
 *                            "PC unreachable" is retried), then run `nightly-fix.ts collect-and-fix` (collect + fix loop + push).
 * Idempotent: a lock file (pid; stale when the pid is dead) allows one watcher; the status is re-read after the wait and a run
 * that someone else already collected is skipped; collect-and-fix has its own lock, so the 02:00 job and the watcher never double-run.
 * Triggers: `nightly:submit` spawns one detached right after queuing, and a launchd StartInterval job (15 min, nightly-install.ts)
 * restarts it when the Mac rebooted or the process died. No inbound ssh to the Mac: the Mac polls the PC. No Mac e2e fallback.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readStatus, type Deps, type RunResult } from './nightly-e2e';
import { blockingSleep } from '../sleep';

export const WATCH_RETRY_MS = 60_000;
/** Give up waiting this long after the run started (the 04:30 retry window of collect-and-fix covers the rest). */
export const WATCH_MAX_MS = 14 * 3_600_000;
/** Longest one `gpu:wait` may block (hours): a job still pending after this, or one the server reports lost, is collected once (recorded not-run). */
export const MAX_RUN_H = 3;
/** Extra tries after an unexpected gpu:wait exit (not 0, 93, 94, 124) before giving up without collecting. */
export const WATCH_OTHER_RETRIES = 1;
const UNREACHABLE = 94;
const LOST = 93;
const TIMED_OUT = 124;

export interface WatchDeps extends Deps {
  pid: number;
  alive: (pid: number) => boolean;
  sleep: (ms: number) => void;
}

export const watchLockPath = (dir: string): string => join(dir, 'nightly-watch.lock');

/** Exclusive lock file holding the pid; a lock whose pid is dead is taken over. */
export function acquireWatchLock(d: WatchDeps): boolean {
  const p = watchLockPath(d.statusDir);
  mkdirSync(d.statusDir, { recursive: true });
  for (let i = 0; i < 2; i++) {
    try {
      writeFileSync(p, `${String(d.pid)}\n`, { flag: 'wx' });
      return true;
    } catch {
      let held = NaN;
      try {
        held = Number(readFileSync(p, 'utf8').trim());
      } catch {
        continue;
      }
      if (Number.isInteger(held) && held > 0 && d.alive(held)) return false;
      // Remove only the dead pid we judged; a racing watcher may already have replaced it with its own live pid.
      try {
        if (Number(readFileSync(p, 'utf8').trim()) === held) rmSync(p, { force: true });
      } catch { /* gone already */ }
    }
  }
  return false;
}

/** Removes the lock only when it still names this process (or is unreadable or absent); never another watcher's live lock. */
export function releaseWatchLock(d: WatchDeps): void {
  const p = watchLockPath(d.statusDir);
  try {
    const held = Number(readFileSync(p, 'utf8').trim());
    if (Number.isInteger(held) && held > 0 && held !== d.pid) return;
  } catch { /* unreadable or absent: nothing of another watcher's to protect */ }
  rmSync(p, { force: true });
}

/** True when the job list says the job is failed or done: a plain red run makes gpu:wait exit with the job's own rc. Any doubt is false. */
function jobEnded(d: WatchDeps, rawId: string): boolean {
  const l = d.run('corepack', ['pnpm', 'gpu:list', '--all'], d.repo, d.env, 120_000);
  if (l.code !== 0) return false;
  for (const line of l.stdout.split('\n')) {
    const cols = line.trim().split(/\s+/);
    if (cols[0] === rawId) return cols[2] === 'failed' || cols[2] === 'done';
  }
  return false;
}

/** gpu:wait prints `job <id>: failed (rc N)` or `job <id>: done` when the job reached a final state. */
export function waitSaysEnded(r: RunResult, rawId: string): boolean {
  const esc = rawId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^job ${esc}: (failed|done)\\b`, 'm').test(`${r.stderr}\n${r.stdout}`);
}

export function watch(d: WatchDeps): number {
  const prev = readStatus(d.statusDir);
  if (!prev || prev.state !== 'pending' || !prev.rawId) {
    d.out(`nightly:watch: nothing to watch (${prev ? prev.state : 'no status'})\n`);
    return 0;
  }
  if (!acquireWatchLock(d)) {
    d.out('nightly:watch: another watcher is running; nothing to do\n');
    return 0;
  }
  try {
    const t0 = d.now().getTime();
    d.out(`nightly:watch: waiting for ${prev.rawId}\n`);
    let otherFails = 0;
    for (;;) {
      const r: RunResult = d.run('corepack', ['pnpm', 'gpu:wait', prev.rawId], d.repo, d.env, MAX_RUN_H * 3_600_000);
      if (r.code !== 0 && r.code !== UNREACHABLE && r.code !== LOST && r.code !== TIMED_OUT && waitSaysEnded(r, prev.rawId)) {
        // gpu:wait exits with the job's own rc when the job failed (jobs.ts): a red run, not a client error.
        d.out(`nightly:watch: ${prev.rawId} ended red (gpu:wait exit ${String(r.code)}); collecting once\n`);
        break;
      }
      if (r.code !== 0 && r.code !== UNREACHABLE && r.code !== LOST && r.code !== TIMED_OUT) {
        // Unexpected exit (spawn error, usage error): the job may still run, so never collect on it.
        if (++otherFails > WATCH_OTHER_RETRIES) {
          if (jobEnded(d, prev.rawId)) {
            d.out(`nightly:watch: ${prev.rawId} ended red (gpu:wait exit ${String(r.code)}); collecting once\n`);
            break;
          }
          d.err(`nightly:watch: gpu:wait failed with exit ${String(r.code)}; not collecting\n`);
          return r.code;
        }
        d.sleep(WATCH_RETRY_MS);
        continue;
      }
      if (r.code !== UNREACHABLE) {
        const why = r.code === TIMED_OUT ? `still pending after ${String(MAX_RUN_H)} h` : r.code === LOST ? 'lost' : 'ended';
        d.out(`nightly:watch: ${prev.rawId} ${why} (gpu:wait exit ${String(r.code)}); collecting once\n`);
        break;
      }
      if (d.now().getTime() - t0 > WATCH_MAX_MS) {
        d.err('nightly:watch: PC still unreachable after the wait limit; leaving it to the 02:00 job\n');
        return UNREACHABLE;
      }
      d.sleep(WATCH_RETRY_MS);
    }
    // The 02:00 job (or a manual collect) may have taken it meanwhile.
    const now = readStatus(d.statusDir);
    if (!now || now.state !== 'pending' || now.rawId !== prev.rawId) {
      d.out(`nightly:watch: already collected (${now ? now.state : 'no status'})\n`);
      return 0;
    }
    const c = d.run('corepack', ['pnpm', 'exec', 'tsx', resolve(d.repo, 'tools/ci/nightly-fix.ts'), 'collect-and-fix'], d.repo, d.env);
    d.out(`nightly:watch: collect-and-fix exit ${String(c.code)}\n`);
    return c.code;
  } finally {
    releaseWatchLock(d);
  }
}

/** Real runner: stdout and stderr are captured (stderr is still echoed), so `waitSaysEnded` can read gpu:wait's `job <id>: failed (rc N)` line. */
export const spawnRun: WatchDeps['run'] = (cmd, args, cwd, env, timeoutMs) => {
  const r = spawnSync(cmd, [...args], { cwd, env: env as NodeJS.ProcessEnv, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...(timeoutMs ? { timeout: timeoutMs } : {}) });
  const stderr = r.stderr ?? '';
  if (stderr) process.stderr.write(stderr);
  return { code: r.status ?? ((r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT' ? TIMED_OUT : 1), stdout: r.stdout ?? '', stderr };
};

export function main(argv: readonly string[], d: WatchDeps): number {
  if (argv.filter((a) => a !== '--')[0] === 'watch') return watch(d);
  d.err('usage: nightly-watch.ts watch\n');
  return 2;
}

if (process.argv[1]?.endsWith('nightly-watch.ts')) {
  const repo = resolve(import.meta.dirname, '../..');
  const run = spawnRun;
  const common = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], repo, process.env).stdout.trim();
  const alive = (pid: number): boolean => {
    try {
      process.kill(pid, 0);
      return true;
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === 'EPERM';
    }
  };
  const sleep = (ms: number): void => blockingSleep(ms);
  process.exit(main(process.argv.slice(2), { env: process.env, repo, statusDir: join(common, 'tte-gate'), now: () => new Date(), run, out: (s) => process.stdout.write(s), err: (s) => process.stderr.write(s), pid: process.pid, alive, sleep }));
}
