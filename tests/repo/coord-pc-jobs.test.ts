import { describe, expect, it } from 'vitest';
import { jobVerdict, waitingPcJobsText } from '../../tools/ci/coord-pc-jobs';
import type { RunRow } from '../../tools/ci/run-ledger';

const row = (rawId: string, event: RunRow['event'], verdict?: string): RunRow =>
  ({ v: 1, runId: rawId, event, kind: 'e2e', machine: 'pc', sha: 'a', startedAt: 't', rawId, ...(verdict ? { verdict } : {}) });

describe('coord-pc-jobs', () => {
  it('maps ledger rows to pending, pass or red', () => {
    expect(jobVerdict('j1', [row('j1', 'start')])).toBe('pending');
    expect(jobVerdict('j2', [row('j2', 'start'), row('j2', 'end', 'pass')])).toBe('pass');
    expect(jobVerdict('j3', [row('j3', 'end', 'red')])).toBe('red');
  });
  it('lists each worktree with a queued job, skips those without', () => {
    const trees = [{ path: '/w/a', branch: 'ba' }, { path: '/w/b', branch: 'bb' }];
    const read = (f: string): string => { if (f.startsWith('/w/a')) return '{"job":"j1"}'; throw new Error('ENOENT'); };
    expect(waitingPcJobsText(trees, [row('j1', 'start')], read)).toBe('ba | j1 | pending');
    expect(waitingPcJobsText(trees, [], () => { throw new Error('x'); })).toBe('(none)');
  });
});
