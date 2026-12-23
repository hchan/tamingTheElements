import { describe, expect, it } from 'vitest';
import { liveLines, liveRows, parseLsofCwd } from '../../tools/ci/pool-live-builders';

const A = '/r/.claude/worktrees/agent-a1';
const B = '/r/.claude/worktrees/agent-b2';
const C = '/r/.claude/worktrees/agent-c3';
const now = 10_000_000;
const claims = [
  { slug: 's-a', worktree: A, since: now - 1000 },
  { slug: 's-a2', worktree: A, since: now - 1000 },
  { slug: 's-b', worktree: B, since: now - 1000 },
  { slug: 's-c', worktree: C, since: now - 1000 },
  { slug: 'old', worktree: '/r/.claude/worktrees/agent-old', since: now - 7 * 3600_000 },
  { slug: 'main-checkout', worktree: '/r', since: now - 1000 },
];

describe('pool:check --live: builders waiting on background runs', () => {
  it('marks active, idle-unmerged and merged, and totals the unmerged ones', () => {
    const procs = parseLsofCwd(`p11\nn${A}/.scratch/sim\np12\nn/elsewhere\np13\nn${C}\n`);
    const rows = liveRows(claims, procs, (wt) => wt === C, now);
    expect(rows.map((r) => [r.worktree, r.state])).toEqual([[A, 'active'], [B, 'idle-unmerged'], [C, 'merged']]);
    expect(rows[0]?.slugs).toEqual(['s-a', 's-a2']);
    expect(liveLines(rows).at(-1)).toBe('live builders: 2');
  });
  it('ignores the excluded pids (this CLI and its wrappers)', () => {
    const rows = liveRows(claims, [{ pid: 5, cwd: B }], () => false, now, new Set([5]));
    expect(rows.find((r) => r.worktree === B)?.state).toBe('idle-unmerged');
  });
  it('ignores the lsof probe itself', () => {
    const rows = liveRows(claims, parseLsofCwd(`p9\ncGit\nn${B}\np10\nclsof\nn${B}\n`), () => false, now);
    expect(rows.find((r) => r.worktree === B)?.pids).toEqual([9]);
  });
  it('parses lsof -Fpn output', () => {
    expect(parseLsofCwd('p1\nfcwd\nn/a\np2\nfcwd\nn/b\n')).toEqual([{ pid: 1, cwd: '/a' }, { pid: 2, cwd: '/b' }]);
  });
});
