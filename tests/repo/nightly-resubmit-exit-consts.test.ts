import { describe, expect, it } from 'vitest';
import { JOB_LOST_EXIT, MAX_RESUBMITS_PER_NIGHT, decideResubmit, isJobLost } from '../../tools/ci/nightly-resubmit';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

const lost = (exit: number): NightlyStatus => ({ state: 'not-run', exit, reason: '' }) as NightlyStatus;

describe('nightly-resubmit exit constants', () => {
  it('pins the constants', () => {
    expect(JOB_LOST_EXIT).toBe(93);
    expect(MAX_RESUBMITS_PER_NIGHT).toBe(1);
  });

  it('isJobLost keys on the lost exit code', () => {
    expect(isJobLost(lost(JOB_LOST_EXIT))).toBe(true);
    expect(isJobLost(lost(94))).toBe(false);
  });

  it('decideResubmit refuses once the per-night cap is reached', () => {
    const d = decideResubmit({ status: lost(JOB_LOST_EXIT), probeUp: true, priorResubmits: MAX_RESUBMITS_PER_NIGHT, now: new Date(0) });
    expect(d.resubmit).toBe(false);
    expect(d.reason).toMatch(/already resubmitted 1 time/);
  });
});
