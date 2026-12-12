import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pushCleanNight, readPushStatus, recordEarlyExit, type PushDeps } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');

describe('nightly-push reads the precheck with readPrecheckChecked', () => {
  let dir: string;
  beforeEach(() => { mkdirSync('.scratch', { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'push-precheck-checked-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  const deps = () => ({ statusDir: dir, now: () => new Date('2026-11-30T02:05:00Z'), out: () => undefined });
  const torn = (): void => { writeFileSync(join(dir, 'nightly-precheck.json'), '{"schema": 1, "sha"'); };

  it('recordEarlyExit names a torn precheck file in the reason', () => {
    torn();
    recordEarlyExit(deps(), SHA, 'lock held', '2026-11-30T02:00:00.000Z');
    expect(readPushStatus(dir)?.reason).toMatch(/lock held; precheck file unusable: invalid JSON/);
  });
  it('recordEarlyExit with no precheck file keeps the plain reason', () => {
    recordEarlyExit(deps(), SHA, 'lock held', '2026-11-30T02:00:00.000Z');
    expect(readPushStatus(dir)?.reason).toBe('lock held');
  });
  it('the clean push run blocks on a torn precheck instead of treating it as absent', () => {
    torn();
    const calls: string[] = [];
    const d: PushDeps = { env: {}, repo: dir, statusDir: dir, now: () => new Date(2026, 11, 8, 2, 0, 0), out: () => undefined, run: (c, args) => {
      calls.push(`${c} ${args.join(' ')}`);
      return { code: 0, stdout: '1', stderr: '' };
    } };
    pushCleanNight(d, finishStatus(pendingStatus(SHA, 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC'), Date.now());
    const s = JSON.parse(readFileSync(join(dir, 'nightly-push-status.json'), 'utf8')) as { blockers: string[]; pushed: boolean };
    expect(s.pushed).toBe(false);
    expect(s.blockers.join(' ')).toMatch(/precheck file unusable: invalid JSON/);
    expect(calls.filter((c) => c.includes('push origin'))).toEqual([]);
  });
});
