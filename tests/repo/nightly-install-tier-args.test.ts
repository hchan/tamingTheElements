import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JOBS, PRECHECK_RETRY_JOBS, WEEKLY_REST_COLLECT_JOB, WEEKLY_REST_JOB, WEEKLY_REST_RETRY_JOB } from '../../tools/ci/nightly-install';

describe('nightly install tier args', () => {
  it('the 23:00 submit job runs the important tier', () => {
    const j = JOBS.filter((x) => x.hour === 23);
    expect(j).toHaveLength(1);
    expect(j[0]?.args).toEqual(['--tier', 'important']);
  });
  it('every submit-retry job runs the important tier', () => {
    expect(PRECHECK_RETRY_JOBS.map((j) => j.label)).toEqual(['dev.tte.nightly-e2e-submit-retry1', 'dev.tte.nightly-e2e-submit-retry2']);
    for (const j of PRECHECK_RETRY_JOBS) expect(j.args, j.label).toEqual(['--tier', 'important']);
  });
  it('the weekly submit and collect jobs run the rest tier', () => {
    expect(WEEKLY_REST_JOB.args).toEqual(['--tier', 'rest']);
    expect(WEEKLY_REST_COLLECT_JOB.args).toEqual(['--tier', 'rest']);
  });
  it('the weekly rest retry job resubmits the rest tier on Sunday between the 10:00 submit and the 14:00 collect', () => {
    const min = (j: { hour: number; minute: number }): number => j.hour * 60 + j.minute;
    expect(WEEKLY_REST_RETRY_JOB.args).toEqual(['--tier', 'rest']);
    expect(WEEKLY_REST_RETRY_JOB.subcommand).toBe('submit-retry');
    expect(WEEKLY_REST_RETRY_JOB.weekday).toBe(WEEKLY_REST_JOB.weekday);
    expect(min(WEEKLY_REST_RETRY_JOB)).toBeGreaterThan(min(WEEKLY_REST_JOB));
    expect(min(WEEKLY_REST_RETRY_JOB)).toBeLessThan(min(WEEKLY_REST_COLLECT_JOB));
  });
  it('PROCESS-FLOW.md names the important tier, not the full suite', () => {
    const doc = readFileSync('docs/PROCESS-FLOW.md', 'utf8');
    expect(doc).toContain('important');
    expect(doc).not.toContain('queues the full suite');
  });
});
