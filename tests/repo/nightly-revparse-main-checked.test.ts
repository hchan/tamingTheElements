import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submit, submitRetry, type Deps } from '../../tools/ci/nightly-e2e';
import { notRunStatus } from '../../tools/ci/nightly-status';

const A = 'a'.repeat(40);
let dir: string;
let out: string;
let err: string;
let calls: string[][];

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-revparse-'));
  mkdirSync(join(dir, 'gate'), { recursive: true });
  out = '';
  err = '';
  calls = [];
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const deps = (revParse: { code: number; stdout: string }): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date(2026, 11, 1, 1, 30),
  run: (cmd, args) => {
    calls.push([cmd, ...args]);
    if (cmd === 'git' && args[0] === 'rev-parse') return { ...revParse, stderr: '' };
    return { code: 0, stdout: '', stderr: '' };
  },
  out: (s) => {
    out += s;
  },
  err: (s) => {
    err += s;
  },
});

const BAD = [
  { code: 1, stdout: '' },
  { code: 0, stdout: '' },
  { code: 0, stdout: 'not-a-sha\n' },
  { code: 1, stdout: A },
];

describe('git rev-parse main is checked', () => {
  it.each(BAD)('submit records "git rev-parse main failed" and never prepares a worktree (%j)', (rp) => {
    expect(submit(deps(rp))).toBe(0);
    expect(err).toContain('git rev-parse main failed');
    expect(err).not.toContain('could not prepare');
    expect(calls.some((c) => c[1] === 'worktree')).toBe(false);
  });

  it.each(BAD)('submit-retry never writes an empty sha to the retry state (%j)', (rp) => {
    const st = notRunStatus(A, new Date(2026, 10, 30, 23, 0).toISOString(), new Date(2026, 11, 1, 0, 30).toISOString(), 1, 'precheck failed at aaaaaaa; not submitted');
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(st));
    expect(submitRetry(deps(rp))).toBe(0);
    expect(out).toContain('git rev-parse main failed');
    const f = join(dir, 'gate', 'nightly-precheck-retry.json');
    expect(existsSync(f) ? readFileSync(f, 'utf8') : '').not.toContain('"failedSha":""');
    expect(existsSync(f)).toBe(false);
  });
});
