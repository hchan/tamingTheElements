import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submitRetry, type Deps } from '../../tools/ci/nightly-e2e';
import { notRunStatus } from '../../tools/ci/nightly-status';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
let dir: string;
let out: string;

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-retry-offset-'));
  mkdirSync(join(dir, 'gate'), { recursive: true });
  out = '';
  const now = new Date(2026, 11, 1, 1, 30);
  const st = notRunStatus(A, new Date(2026, 10, 30, 23, 0).toISOString(), new Date(now.getTime() - 3_600_000).toISOString(), 1, 'precheck failed at aaaaaaa; not submitted');
  writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(st));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const deps = (localOffsetMin?: () => number): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date(2026, 11, 1, 1, 30),
  run: (cmd, args) => ({ code: 0, stdout: cmd === 'git' && args[0] === 'rev-parse' ? B : '', stderr: '' }),
  out: (s) => {
    out += s;
  },
  err: () => undefined,
  ...(localOffsetMin ? { localOffsetMin } : {}),
});

describe('nightly submit-retry uses the OS clock offset', () => {
  it('stops at Node 01:30 when the OS clock is 60 min ahead (02:30)', () => {
    expect(submitRetry(deps(() => 60))).toBe(0);
    expect(out).toContain('past 02:00, stop');
  });
  it('still retries at Node 01:30 with no offset', () => {
    submitRetry(deps(() => 0));
    expect(out).toContain('precheck retry at bbbbbbb');
  });
});

describe('nightly submit-retry log lines carry time and status (nightly-retry-log-context-1223)', () => {
  it('a skip line starts with the local time (OS offset applied) and names the status sha and reason', () => {
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(dir, 'gate', 'nightly-status.json'), 'utf8')) as object, state: 'pass', reason: 'all green' }));
    submitRetry(deps(() => 60));
    expect(out).toBe('nightly: 2026-12-01 02:30 status pass aaaaaaa "all green": precheck retry: no failed precheck or stale-target skip recorded, skip\n');
  });
  it('says status none when no status file exists', () => {
    rmSync(join(dir, 'gate', 'nightly-status.json'));
    submitRetry(deps(() => 0));
    expect(out).toContain('nightly: 2026-12-01 01:30 status none: ');
  });
});

describe('nightly submit-retry with a corrupt retry-state file', () => {
  const stateFile = (): string => join(dir, 'gate', 'nightly-precheck-retry.json');
  const count = (): number => (JSON.parse(readFileSync(stateFile(), 'utf8')) as { count: number }).count;
  it('counts the unreadable file as one retry used, not zero', () => {
    writeFileSync(stateFile(), '{"failedSha":"aaa","count":1,"last');
    submitRetry(deps(() => 0));
    expect(out).toContain('precheck retry at bbbbbbb');
    expect(count()).toBe(2);
  });
  it('a missing file still starts the count at one', () => {
    submitRetry(deps(() => 0));
    expect(count()).toBe(1);
  });
});
