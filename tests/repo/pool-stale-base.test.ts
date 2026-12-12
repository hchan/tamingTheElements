import { describe, expect, it } from 'vitest';
import { MAX_BASE_BEHIND } from '../../tools/ci/mq-runner-pure';
import { EXIT_STALE_WORKTREE_BASE, staleBaseVerdict } from '../../tools/ci/pool-stale-base';

describe('pool:check stale worktree base', () => {
  it('refuses a clean strict ancestor further behind than the merge queue limit', () => {
    const v = staleBaseVerdict({ behind: 230, ownCommits: 0, clean: true }, 'abc1234');
    expect(v).toEqual({ action: 'refuse', line: 'pool:check: worktree base abc1234 is 230 commits behind main; run: git reset --hard main' });
  });
  it('only warns when the worktree has own commits or edits', () => {
    expect(staleBaseVerdict({ behind: 230, ownCommits: 2, clean: true }, 'abc1234').action).toBe('warn');
    expect(staleBaseVerdict({ behind: 230, ownCommits: 0, clean: false }, 'abc1234').action).toBe('warn');
  });
  it('is ok at the merge queue limit and refuses one past it', () => {
    expect(staleBaseVerdict({ behind: MAX_BASE_BEHIND, ownCommits: 0, clean: true }, 'abc1234').action).toBe('ok');
    expect(staleBaseVerdict({ behind: MAX_BASE_BEHIND + 1, ownCommits: 0, clean: true }, 'abc1234').action).toBe('refuse');
  });
  it('uses an exit code distinct from the other pool:check codes', () => {
    expect(EXIT_STALE_WORKTREE_BASE).toBe(25);
  });
});
