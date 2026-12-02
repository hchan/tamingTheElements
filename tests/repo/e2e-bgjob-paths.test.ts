import { describe, expect, it } from 'vitest';
import { bgjobFile, lockRootOf } from '../../tools/ci/e2e-bgjob';

describe('e2e-bgjob paths', () => {
  it('TTE_LOCK_ROOT overrides the git-derived lock root', () => {
    expect(lockRootOf('/x/wt-a', { TTE_LOCK_ROOT: '/custom/locks' })).toBe('/custom/locks');
  });

  it('names the file <worktree>-<kind>-<pid>.json under bgjobs, kind defaulting to e2e', () => {
    expect(bgjobFile('/l', '/x/wt-a', 7)).toBe('/l/bgjobs/wt-a-e2e-7.json');
  });

  it('uses a custom kind', () => {
    expect(bgjobFile('/l', '/x/wt-a', 7, 'gate')).toBe('/l/bgjobs/wt-a-gate-7.json');
  });
});
