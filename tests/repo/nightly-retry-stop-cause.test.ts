import { describe, expect, it } from 'vitest';
import { type RetryStopCause, retryStopCause, shouldResubmitRetry } from '../../tools/ci/nightly-fix-logic-judge';

type In = Parameters<typeof retryStopCause>[0];

const causeCases: readonly (readonly [string, In, RetryStopCause])[] = [
  ['auth text in stderr', { code: 2, stderr: 'Permission denied (publickey)' }, 'auth'],
  ['auth text in stdout', { code: 2, stdout: 'HTTP 401 from server' }, 'auth'],
  ['auth beats exit 99', { code: 99, stderr: 'publickey rejected' }, 'auth'],
  ['auth beats exit 94', { code: 94, stderr: 'auth failed' }, 'auth'],
  ['auth beats exit 95', { code: 95, stderr: '403 forbidden' }, 'auth'],
  ['auth beats a timeout', { code: 1, timedOut: true, stderr: 'auth' }, 'auth'],
  ['exit 99', { code: 99 }, 'sha-mismatch'],
  ['exit 94', { code: 94 }, 'pc-unreachable'],
  ['exit 95', { code: 95 }, 'pc-busy'],
  ['exit 99 beats a timeout', { code: 99, timedOut: true }, 'sha-mismatch'],
  ['exit 94 beats a signal', { code: 94, signal: 'SIGKILL' }, 'pc-unreachable'],
  ['exit 95 beats a timeout', { code: 95, timedOut: true, stdout: 'running' }, 'pc-busy'],
  ['timeout with no output', { code: 1, timedOut: true }, 'queued-never-started'],
  ['signal with no output', { code: 1, signal: 'SIGKILL' }, 'queued-never-started'],
  ['timeout with unrelated output', { code: 1, timedOut: true, stderr: 'queued behind 2 jobs' }, 'queued-never-started'],
  ['timeout after "running"', { code: 1, timedOut: true, stdout: 'running 3 tests' }, 'ran-and-timed-out'],
  ['signal after "started" in stderr', { code: 1, signal: 'SIGTERM', stderr: 'Started worker' }, 'ran-and-timed-out'],
  ['timeout after "passed"', { code: 1, timedOut: true, stdout: '2 passed' }, 'ran-and-timed-out'],
  ['timeout after "failed"', { code: 1, timedOut: true, stdout: '1 failed' }, 'ran-and-timed-out'],
  ['plain unknown exit', { code: 7 }, 'router-stopped'],
  ['exit 89 without timeout', { code: 89, stderr: 'stopped' }, 'router-stopped'],
  ['started text without timeout or signal', { code: 1, stdout: 'running' }, 'router-stopped'],
];

describe('retryStopCause', () => {
  it.each(causeCases)('%s', (_n, input, want) => {
    expect(retryStopCause(input)).toBe(want);
  });
  it('covers every RetryStopCause value', () => {
    const all: RetryStopCause[] = ['auth', 'sha-mismatch', 'pc-unreachable', 'pc-busy', 'ran-and-timed-out', 'queued-never-started', 'router-stopped'];
    expect(new Set(causeCases.map((c) => c[2]))).toEqual(new Set(all));
  });
});

describe('shouldResubmitRetry', () => {
  const starved: In = { code: 1, timedOut: true };
  const reduced = 1000;
  const cases: readonly (readonly [string, In, boolean, number, boolean])[] = [
    ['queued-never-started, first time, exactly enough time', starved, false, reduced, true],
    ['queued-never-started, plenty of time', starved, false, reduced * 10, true],
    ['already resubmitted', starved, true, reduced * 10, false],
    ['one ms short of the reduced timeout', starved, false, reduced - 1, false],
    ['no time left', starved, false, 0, false],
    ['ran-and-timed-out', { code: 1, timedOut: true, stdout: 'running' }, false, reduced * 10, false],
    ['pc-unreachable', { code: 94 }, false, reduced * 10, false],
    ['pc-busy', { code: 95 }, false, reduced * 10, false],
    ['sha-mismatch', { code: 99 }, false, reduced * 10, false],
    ['auth', { code: 1, timedOut: true, stderr: 'auth' }, false, reduced * 10, false],
    ['router-stopped', { code: 7 }, false, reduced * 10, false],
  ];
  it.each(cases)('%s', (_n, input, again, left, want) => {
    expect(shouldResubmitRetry(input, again, left, reduced)).toBe(want);
  });
});
