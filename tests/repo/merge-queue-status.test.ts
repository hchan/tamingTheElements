import { describe, expect, it } from 'vitest';
import { EXIT_STATUS_QUEUED, EXIT_STATUS_UNKNOWN, latestResult, statusReport } from '../../tools/ci/mq-wait-pure';

const log = [
  'mq: worktree-a rc=4',
  'mq: worktree-b rc=0',
  'mq: skip worktree-c (0 ahead or missing)',
  'mq: worktree-d rc=9',
  'mq: worktree-e rc=8',
  'mq: worktree-a rc=0',
].join('\n');

describe('merge:queue --status parse', () => {
  it('takes the latest result of a re-queued branch', () => {
    expect(latestResult(log, 'worktree-a')?.rc).toBe(0);
  });
  it('reports meanings for 0, 4, 8, 9 (deleted tests) and skip', () => {
    expect(statusReport(log, '', 'worktree-b').text).toBe('mq: worktree-b rc=0 (merged)');
    expect(statusReport('mq: worktree-a rc=4', '', 'worktree-a')).toEqual({ rc: 4, text: 'mq: worktree-a rc=4 (conflict)' });
    expect(statusReport(log, '', 'worktree-e').text).toContain('behind main');
    expect(statusReport(log, '', 'worktree-d')).toEqual({ rc: 9, text: 'mq: worktree-d rc=9 (deletes test files)' });
    expect(statusReport(log, '', 'worktree-c').text).toContain('skipped');
  });
  it('says queued while waiting and unknown otherwise', () => {
    expect(statusReport(log, 'worktree-z\tsubject\n', 'worktree-z').rc).toBe(EXIT_STATUS_QUEUED);
    expect(statusReport(log, '', 'worktree-z').rc).toBe(EXIT_STATUS_UNKNOWN);
  });
  it('says queued for a re-queued branch with an earlier result', () => {
    const r = statusReport('mq: a rc=4', 'a\tsubj\n', 'a');
    expect(r.rc).toBe(EXIT_STATUS_QUEUED);
    expect(r.text).toContain('queued');
    expect(r.text).toContain('rc=4');
  });
});
