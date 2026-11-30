import { describe, expect, it } from 'vitest';
import { parseArgs, worktreeBusy } from '../../tools/ci/merge-queue';
import { busyFromLsof, cleanupPlan } from '../../tools/ci/merge-queue-pure';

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
  it('keeps a busy worktree (gate running) but still removes an idle one', () => {
    expect(cleanupPlan({ ...base, busy: true })).toEqual({ action: 'keep', reason: 'gate running' });
    expect(cleanupPlan({ ...base, busy: false }).action).toBe('remove');
  });
  it('detects a process cwd inside the worktree from lsof output', () => {
    const out = 'p1\nn/r/.claude/worktrees/b/src\np2\nn/r/.claude/worktrees/bb\n';
    expect(worktreeBusy('/r/.claude/worktrees/b', () => out)).toBe(true);
    expect(worktreeBusy('/r/.claude/worktrees/c', () => out)).toBe(false);
    expect(worktreeBusy('/r/.claude/worktrees/bb', () => 'n/r/.claude/worktrees/b\n')).toBe(false);
  });
  it('busyFromLsof: busy cwd, unrelated path, near-match path', () => {
    expect(busyFromLsof('p1\nn/r/wt-a\np2\nn/r/wt-a/src\n', '/r/wt-a')).toBe(true);
    expect(busyFromLsof('p1\nn/r/other\n', '/r/wt-a')).toBe(false);
    expect(busyFromLsof('p1\nn/r/wt-ab\np2\nn/r/wt-ab/src\n', '/r/wt-a')).toBe(false);
  });
  it('parses --keep-worktree', () => {
    expect(parseArgs(['b', 's'])).toMatchObject({ keepWorktree: false });
    expect(parseArgs(['--keep-worktree', 'b', 's'])).toMatchObject({ keepWorktree: true });
  });
});
