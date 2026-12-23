import { describe, expect, it } from 'vitest';
import { decideRestRetry } from '../../tools/ci/nightly-rest';
import { WEEKLY_REST_RETRY_JOB, plannedJobs } from '../../tools/ci/nightly-install';

const failed = { state: 'not-run', reason: 'precheck failed at c7e7fa5; not submitted', finishedAt: new Date(2026, 11, 6, 10, 20).toISOString() };
const at = (day: number, h: number, m = 30): Date => new Date(2026, 11, day, h, m);

describe('weekly rest submit retry decision', () => {
  it('retries when this week\'s precheck failed', () => {
    expect(decideRestRetry({ status: failed, now: at(6, 11) }).action).toBe('retry');
  });
  it('skips after a real submit (pending, pass, red)', () => {
    for (const state of ['pending', 'pass', 'red']) {
      const d = decideRestRetry({ status: { ...failed, state, reason: '' }, now: at(6, 11) });
      expect(d.action, state).toBe('skip');
      expect(d.line).toContain('already submitted');
    }
  });
  it('skips a not-run that is not a precheck failure, and a missing status', () => {
    expect(decideRestRetry({ status: { ...failed, reason: 'PC down' }, now: at(6, 11) }).action).toBe('skip');
    expect(decideRestRetry({ status: undefined, now: at(6, 11) }).action).toBe('skip');
  });
  it('stops on a failed record from another week', () => {
    expect(decideRestRetry({ status: failed, now: at(13, 11) }).action).toBe('stop');
  });
  it('is one default Sunday launchd job running submit-retry for the rest tier', () => {
    expect(plannedJobs([])).toContain(WEEKLY_REST_RETRY_JOB);
    expect(WEEKLY_REST_RETRY_JOB.weekday).toBe(0);
  });
});

describe('weekly rest retry on Mon and Tue', () => {
  it('has default 11:30 rest submit-retry jobs for weekdays 0, 1 and 2', () => {
    const days = plannedJobs([]).filter((j) => j.subcommand === 'submit-retry' && j.args?.join(' ') === '--tier rest').map((j) => j.weekday).sort();
    expect(days).toEqual([0, 1, 2]);
  });
});
