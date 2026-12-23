import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JOBS, render, varsFor, WATCH_INTERVAL_SEC, WATCH_JOB } from '../../tools/ci/nightly-install';
import { submit, type RunResult } from '../../tools/ci/nightly-e2e';
import { pendingStatus } from '../../tools/ci/nightly-status';
import { acquireWatchLock, MAX_RUN_H, releaseWatchLock, spawnRun, watch, watchLockPath, type WatchDeps } from '../../tools/ci/nightly-watch';

let dir: string;
let calls: string[];
let sleeps: number[];
let out: string;
let timeouts: (number | undefined)[];

const statusFile = (): string => join(dir, 'gate', 'nightly-status.json');
function setPending(rawId = 'raw-9'): void {
  mkdirSync(join(dir, 'gate'), { recursive: true });
  writeFileSync(statusFile(), JSON.stringify(pendingStatus('c'.repeat(40), rawId, '2026-11-27T22:00:00Z')));
}
function deps(codes: number[], opts: { alive?: boolean; onWait?: () => void } = {}): WatchDeps {
  return {
    env: {},
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now: () => new Date('2026-11-28T01:00:00Z'),
    run: (cmd, args, _cwd, _env, timeoutMs): RunResult => {
      const line = `${cmd} ${args.join(' ')}`;
      calls.push(line);
      if (line.includes('gpu:wait')) {
        timeouts.push(timeoutMs);
        opts.onWait?.();
        return { code: codes.shift() ?? 0, stdout: '', stderr: '' };
      }
      return { code: 0, stdout: '', stderr: '' };
    },
    out: (s) => {
      out += s;
    },
    err: () => undefined,
    pid: 4242,
    alive: () => opts.alive ?? false,
    sleep: (ms) => {
      sleeps.push(ms);
    },
  };
}

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-watch-'));
  calls = [];
  timeouts = [];
  sleeps = [];
  out = '';
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly watcher', () => {
  it('waits for the pending job, then runs collect-and-fix (collect on completion, not at 02:00)', () => {
    setPending();
    expect(watch(deps([0]))).toBe(0);
    expect(calls[0]).toBe('corepack pnpm gpu:wait raw-9');
    expect(calls[1]).toMatch(/nightly-fix\.ts collect-and-fix$/);
    expect(existsSync(watchLockPath(join(dir, 'gate')))).toBe(false);
  });
  it('retries an unexpected gpu:wait exit (1) once, then collects when it recovers to 0', () => {
    setPending();
    watch(deps([1]));
    expect(calls).toHaveLength(3);
    expect(calls[2]).toMatch(/collect-and-fix/);
  });
  it('retries only exit 94 (PC unreachable, e.g. after Mac sleep), pausing between tries', () => {
    setPending();
    watch(deps([94, 94, 0]));
    expect(calls.filter((c) => c.includes('gpu:wait'))).toHaveLength(3);
    expect(sleeps).toEqual([60_000, 60_000]);
    expect(calls[3]).toMatch(/collect-and-fix/);
  });
  it('caps each gpu:wait at MAX_RUN_H; a wait that only looks running (timed out) leads to exactly one collect', () => {
    setPending();
    expect(MAX_RUN_H).toBe(3);
    watch(deps([124, 124, 124]));
    expect(timeouts).toEqual([MAX_RUN_H * 3_600_000]);
    expect(calls.filter((c) => c.includes('gpu:wait'))).toHaveLength(1);
    expect(calls.filter((c) => c.includes('collect-and-fix'))).toHaveLength(1);
    expect(out).toMatch(/still pending after 3 h/);
  });
  it('a lost reply (exit 93) leads to exactly one collect, no more waiting', () => {
    setPending();
    watch(deps([93, 93]));
    expect(calls.filter((c) => c.includes('gpu:wait'))).toHaveLength(1);
    expect(calls.filter((c) => c.includes('collect-and-fix'))).toHaveLength(1);
    expect(out).toMatch(/lost/);
  });
  it('a real gpu:wait exit 1 with the failed line on stderr leads to exactly one collect-and-fix', () => {
    setPending();
    const d = deps([]);
    const fake = [process.execPath, '-e', "process.stderr.write('job raw-9: failed (rc 1)\\n'); process.exit(1)"] as const;
    const base = d.run;
    d.run = (cmd, args, cwd, env, timeoutMs) => {
      if (!args.join(' ').includes('gpu:wait')) return base(cmd, args, cwd, env, timeoutMs);
      calls.push(`${cmd} ${args.join(' ')}`);
      return spawnRun(fake[0], fake.slice(1), process.cwd(), process.env, 30_000);
    };
    expect(watch(d)).toBe(0);
    expect(calls.filter((c) => c.includes('gpu:wait'))).toHaveLength(1);
    expect(calls.filter((c) => c.includes('collect-and-fix'))).toHaveLength(1);
    expect(out).toMatch(/ended red/);
  });
  it('does nothing without a pending run', () => {
    expect(watch(deps([0]))).toBe(0);
    expect(calls).toEqual([]);
  });
  it('is idempotent: a live watcher blocks a second one; a dead pid lock is taken over', () => {
    setPending();
    writeFileSync(watchLockPath(join(dir, 'gate')), '777\n');
    expect(watch(deps([0], { alive: true }))).toBe(0);
    expect(calls).toEqual([]);
    expect(acquireWatchLock(deps([], { alive: false }))).toBe(true);
  });
  it('release leaves a lock another watcher took over, and removes its own', () => {
    const p = watchLockPath(join(dir, 'gate'));
    expect(acquireWatchLock(deps([]))).toBe(true);
    writeFileSync(p, '9999\n');
    releaseWatchLock(deps([]));
    expect(readFileSync(p, 'utf8')).toBe('9999\n');
    writeFileSync(p, '4242\n');
    releaseWatchLock(deps([]));
    expect(existsSync(p)).toBe(false);
  });
  it('watch finally does not delete a lock replaced by another watcher during the wait', () => {
    setPending();
    watch(deps([0], { onWait: () => { writeFileSync(watchLockPath(join(dir, 'gate')), '9999\n'); } }));
    expect(readFileSync(watchLockPath(join(dir, 'gate')), 'utf8')).toBe('9999\n');
  });
  it('skips collect-and-fix when another trigger collected the run while it waited', () => {
    setPending();
    watch(deps([0], { onWait: () => {
          writeFileSync(statusFile(), '{}');
        },
      }));
    expect(calls.filter((c) => c.includes('collect-and-fix'))).toEqual([]);
    expect(out).toMatch(/already collected/);
  });
});

describe('submit starts the watcher; installer adds the backstop', () => {
  it('spawns the detached watcher after queuing', () => {
    mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
    const spawned: string[][] = [];
    const d = {
      ...deps([]),
      run: (cmd: string, args: readonly string[]): RunResult =>
        cmd === 'git' && args[0] === 'rev-parse'
          ? { code: 0, stdout: `${'b'.repeat(40)}\n`, stderr: '' }
          : cmd === 'corepack'
            ? { code: 0, stdout: 'detached: --pc-attach raw-9\n', stderr: '' }
            : { code: 0, stdout: '', stderr: '' },
      spawnDetached: (_c: string, a: readonly string[]) => {
        spawned.push([...a]);
      },
    };
    expect(submit(d)).toBe(0);
    expect(spawned).toHaveLength(1);
    expect(spawned[0]?.join(' ')).toMatch(/nightly-watch\.ts watch$/);
  });
  it('installs a 15 min interval watch job without touching the calendar jobs', () => {
    expect(WATCH_INTERVAL_SEC).toBe(900);
    expect(JOBS).not.toContain(WATCH_JOB);
    const tmpl = readFileSync('tools/ci/launchd/dev.tte.always5-metrics.plist.tmpl', 'utf8');
    const text = render(tmpl, varsFor(WATCH_JOB, { repo: '/r', corepack: '/c', path: '/a', home: '/h', log: '/l' }));
    expect(text).toContain('<integer>900</integer>');
    expect(text).toContain('<string>tools/ci/nightly-watch.ts</string>');
  });
});
