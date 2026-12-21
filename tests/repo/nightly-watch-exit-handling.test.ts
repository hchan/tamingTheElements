import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { RunResult } from '../../tools/ci/nightly-e2e';
import { pendingStatus } from '../../tools/ci/nightly-status';
import { WATCH_MAX_MS, watch, watchLockPath, type WatchDeps } from '../../tools/ci/nightly-watch';

let dir: string;
let calls: string[];
let out: string;
const statusFile = (): string => join(dir, 'gate', 'nightly-status.json');

function deps(next: () => number, now: () => Date, listed = '', waitErr = ''): WatchDeps {
  return {
    env: {},
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now,
    run: (cmd, args): RunResult => {
      const line = `${cmd} ${args.join(' ')}`;
      calls.push(line);
      return { code: line.includes('gpu:wait') ? next() : 0, stdout: line.includes('gpu:list') ? listed : '', stderr: line.includes('gpu:wait') ? waitErr : '' };
    },
    out: (s) => {
      out += s;
    },
    err: () => undefined,
    pid: 4242,
    alive: () => false,
    sleep: () => undefined,
  };
}

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-watch-exit-'));
  calls = [];
  out = '';
  mkdirSync(join(dir, 'gate'), { recursive: true });
  writeFileSync(statusFile(), JSON.stringify(pendingStatus('c'.repeat(40), 'raw-9', '2026-11-27T22:00:00Z')));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly watcher exit handling', () => {
  it('unexpected gpu:wait exits (1 then 2): no "ended", no collect, nonzero', () => {
    const codes = [1, 2];
    const code = watch(deps(() => codes.shift() ?? 2, () => new Date('2026-11-28T01:00:00Z')));
    expect(code).not.toBe(0);
    expect(out).not.toContain('ended');
    expect(calls.some((c) => c.includes('collect-and-fix'))).toBe(false);
    expect(existsSync(watchLockPath(join(dir, 'gate')))).toBe(false);
  });
  it('gpu:wait exits 1 and the job list says failed: collects exactly once', () => {
    const code = watch(deps(() => 1, () => new Date('2026-11-28T01:00:00Z'), 'raw-8  me  done\nraw-9  me  failed\n'));
    expect(code).toBe(0);
    expect(out).toContain('ended red (gpu:wait exit 1); collecting once');
    expect(calls.filter((c) => c.includes('collect-and-fix'))).toHaveLength(1);
  });
  it('gpu:wait exits with the job rc and says the job failed, job list lacks it: collects exactly once', () => {
    const code = watch(deps(() => 1, () => new Date('2026-11-28T01:00:00Z'), 'raw-8  me  done\n', 'job raw-9: failed (rc 1)\n'));
    expect(code).toBe(0);
    expect(out).toContain('ended red (gpu:wait exit 1); collecting once');
    expect(calls.filter((c) => c.includes('collect-and-fix'))).toHaveLength(1);
    expect(calls.filter((c) => c.includes('gpu:wait'))).toHaveLength(1);
  });
  it('gpu:wait exits 1 and the job list says running: no collect', () => {
    const code = watch(deps(() => 1, () => new Date('2026-11-28T01:00:00Z'), 'raw-9  me  running\n'));
    expect(code).toBe(1);
    expect(calls.some((c) => c.includes('collect-and-fix'))).toBe(false);
  });
  it('PC unreachable past WATCH_MAX_MS: exit 94, status untouched, lock released', () => {
    const before = readFileSync(statusFile(), 'utf8');
    let t = Date.parse('2026-11-28T01:00:00Z');
    const code = watch(
      deps(
        () => 94,
        () => new Date((t += WATCH_MAX_MS / 2 + 1)),
      ),
    );
    expect(code).toBe(94);
    expect(calls.some((c) => c.includes('collect-and-fix'))).toBe(false);
    expect(readFileSync(statusFile(), 'utf8')).toBe(before);
    expect(existsSync(watchLockPath(join(dir, 'gate')))).toBe(false);
  });
});
