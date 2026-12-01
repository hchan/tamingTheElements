import { describe, expect, it } from 'vitest';
import { renderJob, type JobSpec } from '../../tools/ci/pc-job';

const base: JobSpec = {
  id: '20261130-120000-unit-reap',
  lane: 'unit',
  source: { sha: 'a'.repeat(40), ref: 'refs/tte-remote/x', sha256: 'b'.repeat(64), bundle: 'src.bundle' },
  command: [],
  env: {},
  fetch: [],
  preflight: false,
  kind: 'gate',
};

describe('pc-job leftover sleep reap', () => {
  it('a gate job reaps the leaked long sleeps after the lane lock and before the run', () => {
    const { jobSh } = renderJob(base);
    const reap = jobSh.indexOf("sleep [12][0-9]{5,6}");
    expect(reap).toBeGreaterThan(jobSh.indexOf('HOLDING=1\n', jobSh.indexOf('until flock')));
    expect(reap).toBeLessThan(jobSh.indexOf('# 6. Run.'));
  });

  it('a non-gate job never reaps sleeps', () => {
    const { jobSh } = renderJob({ ...base, lane: 'short', kind: undefined, command: ['corepack', 'pnpm', 'e2e'] });
    expect(jobSh).not.toContain('sleep [12]');
  });
});
