import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { liveLines, liveRows, parseLsofCwd, runLive } from '../../tools/ci/pool-live-builders';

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
    const procs = parseLsofCwd(`p11\nn${A}/.scratch/sim\np12\nn/elsewhere\n`);
    const rows = liveRows(claims, procs, (wt) => wt === C, now);
    expect(rows.map((r) => [r.worktree, r.state])).toEqual([[A, 'active'], [B, 'idle-unmerged'], [C, 'merged']]);
    expect(rows[0]?.slugs).toEqual(['s-a', 's-a2']);
    expect(liveLines(rows).at(-1)).toBe('live builders: 2');
  });
  it('counts a worktree whose HEAD is in main (nothing committed yet) while a process of its own is alive', () => {
    const rows = liveRows(claims, parseLsofCwd(`p13\nn${C}/tools\n`), () => true, now);
    expect(rows.map((r) => [r.worktree, r.state])).toEqual([[A, 'merged'], [B, 'merged'], [C, 'active']]);
    expect(liveLines(rows).at(-1)).toBe('live builders: 1');
  });
  it('ignores a leftover esbuild service', () => {
    const rows = liveRows(claims, parseLsofCwd(`p9\ncesbuild\nn${C}\n`), () => true, now);
    expect(rows.find((r) => r.worktree === C)?.state).toBe('merged');
  });
  it('ignores the excluded pids (this CLI and its wrappers)', () => {
    const rows = liveRows(claims, [{ pid: 5, cwd: B }], () => false, now, new Set([5]));
    expect(rows.find((r) => r.worktree === B)?.state).toBe('idle-unmerged');
  });
  it('ignores the lsof probe itself', () => {
    const rows = liveRows(claims, parseLsofCwd(`p9\ncGit\nn${B}\np10\nclsof\nn${B}\n`), () => false, now);
    expect(rows.find((r) => r.worktree === B)?.pids).toEqual([9]);
  });
  it('--live reports an existing uncommitted worktree as active and a removed one as merged', () => {
    const root = mkdtempSync(join(resolve('.scratch'), 'tte-live-cli-'));
    const kept = join(root, '.claude/worktrees/agent-kept'), gone = join(root, '.claude/worktrees/agent-gone');
    const oldPath = process.env['PATH'];
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      for (const d of [kept, join(root, 'claims'), join(root, 'bin')]) mkdirSync(d, { recursive: true });
      for (const [slug, worktree] of [['k', kept], ['g', gone]] as const) writeFileSync(join(root, 'claims', `${slug}.json`), JSON.stringify({ slug, worktree, since: now - 1000 }));
      writeFileSync(join(root, 'bin/lsof'), `#!/bin/sh\nprintf 'p999991\\ncnode\\nn${kept}\\np999992\\ncnode\\nn${gone}\\n'\n`);
      chmodSync(join(root, 'bin/lsof'), 0o755);
      process.env['PATH'] = `${join(root, 'bin')}:${oldPath ?? ''}`;
      runLive(root, now);
      expect(log.mock.calls.map((c) => String(c[0])).sort()).toEqual([`active ${kept} (k; pids 999991)`, 'live builders: 1', `merged ${gone} (g)`]);
    } finally {
      process.env['PATH'] = oldPath;
      log.mockRestore();
      rmSync(root, { recursive: true, force: true });
    }
  });
  it('parses lsof -Fpn output', () => {
    expect(parseLsofCwd('p1\nfcwd\nn/a\np2\nfcwd\nn/b\n')).toEqual([{ pid: 1, cwd: '/a' }, { pid: 2, cwd: '/b' }]);
  });
});
