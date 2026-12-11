import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { morningReport } from '../../tools/ci/nightly-fix-logic';
import { earlyExitStatus, needsEarlyReason, pushReason, readPushStatus, recordEarlyExit } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');

describe('push status always carries a one-line reason (early exits)', () => {
  const NB = '2026-11-30T02:00:00.000Z';
  let dir: string;
  beforeEach(() => { mkdirSync('.scratch', { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'push-reason-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  const deps = () => ({ statusDir: dir, now: () => new Date('2026-11-30T02:05:00Z'), out: () => undefined });

  it('pushReason is pushed, the flattened blockers, or a placeholder; never empty or multi-line', () => {
    expect(pushReason(true, [])).toBe('pushed');
    expect(pushReason(false, ['a\nb', 'c'])).toBe('a b; c');
    expect(pushReason(false, [])).toBe('no reason recorded');
    expect(pushReason(false, ['x'.repeat(999)])).toHaveLength(300);
  });
  it('earlyExitStatus is pushed:false with the reason as its blocker', () => {
    const s = earlyExitStatus(SHA, 'lock held', 't');
    expect(s).toMatchObject({ pushed: false, sha: SHA, reason: 'lock held', blockers: ['lock held'] });
  });
  it('needsEarlyReason: none or older than this run needs one, a fresh one does not', () => {
    const s = earlyExitStatus(SHA, 'r', '2026-11-30T02:01:00.000Z');
    expect(needsEarlyReason(undefined, NB)).toBe(true);
    expect(needsEarlyReason({ ...s, finishedAt: '2026-11-29T02:01:00.000Z' }, NB)).toBe(true);
    expect(needsEarlyReason(s, NB)).toBe(false);
  });
  it('recordEarlyExit writes a readable status, and does not overwrite a fresh one', () => {
    recordEarlyExit(deps(), SHA, 'another nightly run holds the lock', NB);
    expect(readPushStatus(dir)).toMatchObject({ pushed: false, reason: 'another nightly run holds the lock' });
    recordEarlyExit(deps(), SHA, 'second', NB);
    expect(readPushStatus(dir)?.reason).toBe('another nightly run holds the lock');
  });
  it('the morning report (nightly:status) shows the reason of an early exit', () => {
    const night = finishStatus(pendingStatus(SHA, 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
    const push = { ...earlyExitStatus(SHA, 'dirty tree', 't'), blockers: [] };
    expect(morningReport({ status: night, fix: undefined, push, nowMs: Date.now() })[0]).toBe('NOT PUSHED: dirty tree');
  });
});
