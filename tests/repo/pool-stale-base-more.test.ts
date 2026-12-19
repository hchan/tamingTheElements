import { describe, expect, it } from 'vitest';
import { staleBaseVerdict } from '../../tools/ci/pool-stale-base';

describe('staleBaseVerdict details', () => {
  it('is ok for any fresh base whatever the other facts say', () => {
    expect(staleBaseVerdict({ behind: 0, ownCommits: 0, clean: true }, 'a')).toEqual({ action: 'ok' });
    expect(staleBaseVerdict({ behind: 5, ownCommits: 9, clean: false }, 'a')).toEqual({ action: 'ok' });
  });
  it('honours a custom max at the boundary', () => {
    expect(staleBaseVerdict({ behind: 10, ownCommits: 0, clean: true }, 's', 10).action).toBe('ok');
    expect(staleBaseVerdict({ behind: 11, ownCommits: 0, clean: true }, 's', 10).action).toBe('refuse');
    expect(staleBaseVerdict({ behind: 11, ownCommits: 1, clean: true }, 's', 10).action).toBe('warn');
  });
  it('warn line names sha, behind count and the limit exactly', () => {
    const v = staleBaseVerdict({ behind: 12, ownCommits: 1, clean: true }, 'cafe123', 10);
    expect(v).toEqual({
      action: 'warn',
      line: 'pool:check: warning: worktree base cafe123 is 12 commits behind main (limit 10); rebase or merge main before merge:queue (it refuses a stale base, rc 8)',
    });
  });
  it('warns when both own commits and edits exist', () => {
    expect(staleBaseVerdict({ behind: 500, ownCommits: 3, clean: false }, 's').action).toBe('warn');
  });
  it('refuse line uses the sha and behind count passed in', () => {
    const v = staleBaseVerdict({ behind: 101, ownCommits: 0, clean: true }, 'f00ba47');
    expect(v).toEqual({ action: 'refuse', line: 'pool:check: worktree base f00ba47 is 101 commits behind main; run: git reset --hard main' });
  });
});
