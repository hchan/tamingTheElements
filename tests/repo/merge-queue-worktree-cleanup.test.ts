import { describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/merge-queue';
import { cleanupPlan } from '../../tools/ci/merge-queue-pure';

const base = { keepWorktree: false, path: '/r/.claude/worktrees/b', cwd: '/r', statusLines: [] as string[] };

describe('merge:queue removes the merged worktree by default', () => {
  it('removes a clean one and archives untracked files first', () => {
    expect(cleanupPlan(base)).toMatchObject({ action: 'remove', archiveUntracked: false });
    expect(cleanupPlan({ ...base, statusLines: ['?? ideas/brainstorm/x.md'] })).toMatchObject({ action: 'remove', archiveUntracked: true });
  });
  it('keeps the worktree on tracked edits, --keep-worktree, no worktree, or the current checkout', () => {
    expect(cleanupPlan({ ...base, statusLines: [' M src/a.ts'] }).action).toBe('keep');
    expect(cleanupPlan({ ...base, keepWorktree: true }).action).toBe('keep');
    expect(cleanupPlan({ ...base, path: undefined }).action).toBe('keep');
    expect(cleanupPlan({ ...base, path: '/r' }).action).toBe('keep');
  });
  it('parses --keep-worktree', () => {
    expect(parseArgs(['b', 's'])).toMatchObject({ keepWorktree: false });
    expect(parseArgs(['--keep-worktree', 'b', 's'])).toMatchObject({ keepWorktree: true });
  });
});
