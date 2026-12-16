import { describe, expect, it } from 'vitest';
import { classifyReds, retryStopReason } from '../../tools/ci/nightly-fix-logic';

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
