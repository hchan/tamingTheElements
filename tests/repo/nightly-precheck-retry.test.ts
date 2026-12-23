import { describe, expect, it } from 'vitest';
import { decidePrecheckRetry, PRECHECK_RETRY_MAX, type RetryInput } from '../../tools/ci/nightly-precheck-retry';
import { PRECHECK_RETRY_JOBS } from '../../tools/ci/nightly-install';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const failed = { state: 'not-run', sha: A, reason: 'precheck failed at aaaaaaa; not submitted', finishedAt: new Date(2026, 10, 30, 23, 40).toISOString() };
const at = (h: number, m = 15): Date => new Date(2026, 11, 1, h, m);
const base: RetryInput = { status: failed, mainSha: B, now: at(0), retriesDone: 0 };

describe('nightly precheck retry decision', () => {
  it('retries when main moved since the failed sha', () => {
    expect(decidePrecheckRetry(base).action).toBe('retry');
  });
  it('retries a stale-target skip once main moved (2026-12-22: the 23:00 nightly skipped, no retry followed)', () => {
    expect(decidePrecheckRetry({ ...base, status: { ...failed, reason: 'stale target aaaaaaa 81 behind main' } }).action).toBe('retry');
  });
  it('skips when main is unchanged, and logs it', () => {
    expect(decidePrecheckRetry({ ...base, mainSha: A })).toEqual({ action: 'skip', line: 'precheck retry: main unchanged, skip' });
  });
  it('skips when there is no failed precheck record', () => {
    expect(decidePrecheckRetry({ ...base, status: { ...failed, state: 'pending', reason: '' } }).action).toBe('skip');
    expect(decidePrecheckRetry({ ...base, status: undefined }).action).toBe('skip');
  });
  it('stops after the retry cap', () => {
    expect(decidePrecheckRetry({ ...base, retriesDone: PRECHECK_RETRY_MAX - 1 }).action).toBe('retry');
    expect(decidePrecheckRetry({ ...base, retriesDone: PRECHECK_RETRY_MAX }).action).toBe('stop');
  });
  it('stops at 02:00 and later, and on a stale failure', () => {
    expect(decidePrecheckRetry({ ...base, now: at(1, 59) }).action).toBe('retry');
    expect(decidePrecheckRetry({ ...base, now: at(2, 0) }).action).toBe('stop');
    expect(decidePrecheckRetry({ ...base, now: new Date(2026, 11, 3, 0, 15) }).action).toBe('stop');
  });
  it('skips while the previous retry gate is still running', () => {
    expect(decidePrecheckRetry({ ...base, retriesDone: 1, lastStartMs: at(0).getTime() - 3_600_000 }).action).toBe('skip');
  });
  it('is scheduled by two default launchd jobs before 02:00', () => {
    expect(PRECHECK_RETRY_JOBS.map((j) => `${String(j.hour)}:${String(j.minute)}`)).toEqual(['0:15', '1:15']);
    expect(PRECHECK_RETRY_JOBS.every((j) => j.subcommand === 'submit-retry')).toBe(true);
  });
  it('stop hour follows the OS hour via the injected offset (node-tz-offset-vs-os)', () => {
    // Node says 01:30 but the OS says 02:30: past the stop hour.
    expect(decidePrecheckRetry({ ...base, now: at(1, 30), localOffsetMin: 60 }).action).toBe('stop');
    // Node says 02:30 but the OS says 01:30: still inside the window.
    expect(decidePrecheckRetry({ ...base, now: at(2, 30), localOffsetMin: -60 }).action).toBe('retry');
    expect(decidePrecheckRetry({ ...base, now: at(1, 30) }).action).toBe('retry');
  });
});
