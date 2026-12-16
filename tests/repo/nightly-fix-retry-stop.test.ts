import { describe, expect, it } from 'vitest';
import { classifyReds, RERUN_TIMEOUT_MS, RESUBMIT_TIMEOUT_MS, retryStopReason, shouldResubmitRetry } from '../../tools/ci/nightly-fix-logic';

const red = [{ file: 'tests/e2e/a.spec.ts', title: 'a' }];

describe('classification retry stop evidence', () => {
  it('a timed-out, signalled retry names the router exit and queued-never-started', () => {
    const why = retryStopReason({ code: 1, signal: 'SIGKILL', timedOut: true, stderr: 'queued behind 2 jobs on ssh://me@10.0.0.5/x' });
    expect(why).toContain('router exit 1');
    expect(why).toContain('cause queued-never-started');
    expect(why).toContain('stderr tail');
    expect(why).not.toMatch(/10\.0\.0\.5|me@|ssh:\/\//);
    const c = classifyReds(red, { kind: 'stopped', reason: why }, () => 'P1');
    expect(c[0]?.reason).toContain('router exit 1');
  });
  it('a timeout after output shows the run started is ran-and-timed-out', () => {
    expect(retryStopReason({ code: 1, timedOut: true, stdout: 'running 3 tests' })).toContain('cause ran-and-timed-out');
  });
  it('exit 99 is a sha mismatch, 94 unreachable, auth text is auth', () => {
    expect(retryStopReason({ code: 99 })).toMatch(/router exit 99, cause sha-mismatch/);
    expect(retryStopReason({ code: 94 })).toContain('cause pc-unreachable');
    expect(retryStopReason({ code: 2, stderr: 'Permission denied (publickey)' })).toContain('cause auth');
  });
});

describe('one bounded re-submit of a starved retry', () => {
  const starved = { code: 1, signal: 'SIGKILL' as const, timedOut: true, stderr: 'queued behind 2 jobs' };
  it('re-submits a queued-never-started retry once, only with the reduced timeout left', () => {
    expect(shouldResubmitRetry(starved, false, RESUBMIT_TIMEOUT_MS, RESUBMIT_TIMEOUT_MS)).toBe(true);
    expect(shouldResubmitRetry(starved, true, RESUBMIT_TIMEOUT_MS, RESUBMIT_TIMEOUT_MS)).toBe(false);
    expect(shouldResubmitRetry(starved, false, RESUBMIT_TIMEOUT_MS - 1, RESUBMIT_TIMEOUT_MS)).toBe(false);
  });
  it('never re-submits other causes', () => {
    expect(shouldResubmitRetry({ code: 1, timedOut: true, stdout: 'running 3 tests' }, false, 1e9, RESUBMIT_TIMEOUT_MS)).toBe(false);
    expect(shouldResubmitRetry({ code: 94 }, false, 1e9, RESUBMIT_TIMEOUT_MS)).toBe(false);
  });
  it('reduced timeout is shorter than the first retry', () => {
    expect(RESUBMIT_TIMEOUT_MS).toBeLessThan(RERUN_TIMEOUT_MS);
  });
});
