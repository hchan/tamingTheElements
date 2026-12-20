import { describe, expect, it } from 'vitest';
import { EST_JOB_SEC, formatQueueWait } from '../../tools/ci/e2e-queue-eta';

describe('formatQueueWait', () => {
  it('gives position and an ETA labelled estimate', () => {
    const line = formatQueueWait('raw-1', 3, 30, 60, 300);
    expect(line).toBe('PC queue: 3 job(s) ahead of raw-1 (position 4), waited 30 s of 60 s, ETA about 15 min (estimate, 300 s per job assumed)');
  });
  it('rounds the ETA up and defaults to EST_JOB_SEC', () => {
    expect(formatQueueWait('r', 1, 0, 10, 61)).toContain('ETA about 2 min (estimate');
    expect(formatQueueWait('r', 2, 0, 10)).toContain(`${String(EST_JOB_SEC)} s per job assumed`);
  });
});
