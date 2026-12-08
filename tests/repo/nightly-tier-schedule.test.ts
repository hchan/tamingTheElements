import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JOBS, type Job, plannedJobs, PRECHECK_RETRY_JOBS, render, varsFor, WEEKLY_REST_JOB } from '../../tools/ci/nightly-install';

const tmpl = readFileSync('tools/ci/launchd/dev.tte.nightly-e2e.plist.tmpl', 'utf8');
const o = { repo: '/r', corepack: '/c', path: '/p', home: '/h', log: '/l' };
const slot = (j: { hour: number; minute: number; weekday?: number }): string => `${j.weekday === undefined ? '*' : String(j.weekday)} ${String(j.hour)}:${String(j.minute)}`;

describe('nightly tier schedule', () => {
  it('the 23:00 nightly submit runs --tier important', () => {
    const job = JOBS.find((j) => j.label === 'dev.tte.nightly-e2e-submit');
    expect(job).toMatchObject({ subcommand: 'submit', hour: 23, minute: 0, args: ['--tier', 'important'] });
    const text = render(tmpl, varsFor(job as Job, o));
    expect(text).toMatch(/<string>submit<\/string>\s*<string>--tier<\/string>\s*<string>important<\/string>/);
    expect(text).not.toContain('Weekday');
  });
  it('both submit-retry jobs run --tier important', () => {
    expect(PRECHECK_RETRY_JOBS).toHaveLength(2);
    for (const job of PRECHECK_RETRY_JOBS) {
      expect(job.args).toEqual(['--tier', 'important']);
      expect(render(tmpl, varsFor(job, o))).toMatch(/<string>submit-retry<\/string>\s*<string>--tier<\/string>\s*<string>important<\/string>/);
    }
  });
  it('a weekly rest job runs --tier rest on Sunday, away from the 02:00 collect and 05:00 diagnose slots', () => {
    expect(plannedJobs([])).toContain(WEEKLY_REST_JOB);
    expect(WEEKLY_REST_JOB).toMatchObject({ subcommand: 'submit', script: 'tools/ci/nightly-e2e.ts', weekday: 0, args: ['--tier', 'rest'] });
    const text = render(tmpl, varsFor(WEEKLY_REST_JOB, o));
    expect(text).toMatch(/<string>--tier<\/string>\s*<string>rest<\/string>/);
    expect(text).toMatch(/<key>Weekday<\/key>\s*<integer>0<\/integer>/);
    expect(WEEKLY_REST_JOB.hour).toBeGreaterThanOrEqual(7);
    expect(new Set(plannedJobs([]).map((j) => j.label)).size).toBe(plannedJobs([]).length);
  });
  it('no other job schedule changed', () => {
    expect(JOBS.map((j) => `${j.label} ${slot(j)}`)).toEqual([
      'dev.tte.nightly-e2e-submit * 23:0',
      'dev.tte.nightly-e2e-collect * 2:0',
      'dev.tte.nightly-diagnose * 5:0',
      'dev.tte.nightly-e2e-report * 9:0',
    ]);
    expect(PRECHECK_RETRY_JOBS.map(slot)).toEqual(['* 0:15', '* 1:15']);
    expect(JOBS.filter((j) => j.args)).toHaveLength(1);
  });
});
