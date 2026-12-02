import { describe, expect, it, vi } from 'vitest';
import { fix } from '../../tools/ci/nightly-fix';
import { deps, status, useHarness, writeRed } from './nightly-fix-harness';

// The loop returns 0 without writing anything (any early return that forgot to): fix() must still record why.
vi.mock('../../tools/ci/nightly-fix-loop', () => ({ fixInner: vi.fn(() => 0) }));

describe('fix(): a silent return still leaves a status', () => {
  useHarness();
  it('writes needs-human, pushed:false, the sha and the reason', () => {
    writeRed();
    expect(fix(deps(), false, {})).toBe(0);
    const s = status() as ReturnType<typeof status> & { sha: string };
    expect(s.pushed).toBe(false);
    expect(s.state).toBe('needs-human');
    expect(s.sha).toBe('c'.repeat(40));
    expect(s.blockers).toEqual(['fix loop returned 0 without recording a status']);
  });
});
