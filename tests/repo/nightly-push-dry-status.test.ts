import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FixDeps } from '../../tools/ci/nightly-fix-types';
import { dryPushStatus } from '../../tools/ci/nightly-push-dry';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
const T = (h: number, m: number): Date => new Date(2026, 10, 30, h, m, 0);

/** dryPushStatus must never claim "WOULD PUSH" (or return pushed:true) for a red, not-run, pending or missing status. */
describe('dryPushStatus never reports WOULD PUSH without a clean usable night', () => {
  let dir: string;
  let calls: string[];
  let out: string;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-push-dry-status-'));
    mkdirSync(join(dir, 'gate'), { recursive: true });
    calls = [];
    out = '';
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const deps = (): FixDeps => ({
    env: {},
    repo: dir,
    statusDir: join(dir, 'gate'),
    now: () => T(23, 30),
    sleep: () => undefined,
    out: (s) => {
      out += s;
    },
    err: () => undefined,
    run: (cmd, args) => {
      const line = `${cmd} ${args.join(' ')}`;
      calls.push(line);
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
      if (line === `git merge-base --is-ancestor origin/main ${SHA}`) return ok();
      if (line === `git merge-base --is-ancestor ${SHA} origin/main`) return ok('', 1);
      if (line === 'git rev-parse main') return ok(`${SHA}\n`);
      if (line === `git merge-base --is-ancestor ${SHA} main`) return ok();
      if (line === `git rev-list --count origin/main..${SHA}`) return ok('2\n');
      return ok();
    },
  });
  const write = (st: unknown): void => {
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(st));
  };
  const pending = () => pendingStatus(SHA, 'raw-1', T(23, 0).toISOString());
  const notPushed = (r: { status: { pushed: boolean } | undefined }): void => {
    expect(out.length).toBeGreaterThan(0);
    expect(out).not.toContain('WOULD PUSH');
    expect(r.status?.pushed ?? false).toBe(false);
    expect(calls.filter((c) => c.startsWith('git push'))).toEqual([]);
  };
  const redStatus = () => ({ ...finishStatus(pending(), 1, { passed: 1, failed: [{ file: 'a.spec.ts', title: 'x' }], flaky: [] }, [], 'f', 'PC'), finishedAt: T(23, 10).toISOString() });

  it('control: a clean fresh status does report WOULD PUSH', () => {
    write({ ...finishStatus(pending(), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC'), finishedAt: T(23, 10).toISOString() });
    const r = dryPushStatus(deps());
    expect(out).toContain('WOULD PUSH');
    expect(r.status?.pushed).toBe(true);
  });
  it('missing status file: no status, no push, exit 0', () => {
    const r = dryPushStatus(deps());
    expect(r.code).toBe(0);
    expect(r.status).toBeUndefined();
    expect(out).toContain('no nightly status found');
    notPushed(r);
  });
  it('red status (new failure): not WOULD PUSH, no push argv', () => {
    write(redStatus());
    notPushed(dryPushStatus(deps()));
  });
  it('not-run status (job produced no results): not WOULD PUSH, no push argv', () => {
    write({ ...finishStatus(pending(), 94, undefined, [], 'f', 'PC'), finishedAt: T(23, 10).toISOString() });
    notPushed(dryPushStatus(deps()));
  });
  it('pending status (never collected): not WOULD PUSH, no push argv', () => {
    write(pending());
    notPushed(dryPushStatus(deps()));
  });
  it('red status with --assume-fresh is still not WOULD PUSH', () => {
    write(redStatus());
    notPushed(dryPushStatus(deps(), true));
  });
});
