import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { alreadyMerged, ensureForkFresh, forkBehind, MAX_FORK_BEHIND, parseMergeTreeConflicts, staleForkMessage, type ForkFreshDeps } from '../../tools/ci/merge-queue-fork';

const scratch = join(process.cwd(), '.scratch', 'merge-queue-fork-test');
function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', timeout: 20000 }).trim();
}
function commit(cwd: string, name: string): void {
  writeFileSync(join(cwd, name), name);
  git(cwd, 'add', '.');
  git(cwd, 'commit', '-q', '-m', name);
}

describe('git helpers on a temporary repo', () => {
  mkdirSync(scratch, { recursive: true });
  const repo = mkdtempSync(join(scratch, 'r-'));
  git(repo, 'init', '-q', '-b', 'main');
  commit(repo, 'a');
  git(repo, 'branch', 'feat');
  commit(repo, 'b');
  commit(repo, 'c');
  git(repo, 'checkout', '-q', '-b', 'side', 'feat');
  commit(repo, 'd');
  git(repo, 'checkout', '-q', 'main');

  it('forkBehind is 0 when the branch is at main and counts main-only commits otherwise', () => {
    expect(forkBehind('main', repo, 'main')).toBe(0);
    expect(forkBehind('feat', repo, 'main')).toBe(2);
    expect(forkBehind('side', repo, 'main')).toBe(2);
  });

  it('forkBehind counts a merge once on the first parent', () => {
    git(repo, 'merge', '--no-ff', '-q', '-m', 'm', 'side');
    expect(forkBehind('feat', repo, 'main')).toBe(3);
  });

  it('alreadyMerged is true only for an ancestor of into', () => {
    expect(alreadyMerged('feat', repo, 'main')).toBe(true);
    expect(alreadyMerged('main', repo, 'main')).toBe(true);
    git(repo, 'checkout', '-q', '-b', 'ahead', 'main');
    commit(repo, 'e');
    git(repo, 'checkout', '-q', 'main');
    expect(alreadyMerged('ahead', repo, 'main')).toBe(false);
    expect(alreadyMerged('main', repo, 'ahead')).toBe(true);
  });
});

describe('staleForkMessage', () => {
  it('allows behind at or below the limit, including fork point equal to main', () => {
    expect(staleForkMessage('b', 0)).toBeUndefined();
    expect(staleForkMessage('b', MAX_FORK_BEHIND)).toBeUndefined();
    expect(staleForkMessage('b', 5, 5)).toBeUndefined();
  });
  it('refuses one past the limit and names branch, count and limit', () => {
    const m = staleForkMessage('feat', MAX_FORK_BEHIND + 1);
    expect(m).toContain('feat');
    expect(m).toContain(String(MAX_FORK_BEHIND + 1));
    expect(m).toContain(`limit ${String(MAX_FORK_BEHIND)}`);
    expect(m).toContain('--allow-stale');
    expect(staleForkMessage('b', 6, 5)).toContain('limit 5');
  });
});

describe('parseMergeTreeConflicts', () => {
  it('returns the unique file names between the tree line and the blank line', () => {
    const out = 'abc123\nsrc/a.ts\nsrc/b.ts\nsrc/a.ts\n\nAuto-merging src/a.ts\nCONFLICT (content): x\n';
    expect(parseMergeTreeConflicts(out)).toEqual(['src/a.ts', 'src/b.ts']);
  });
  it('is empty for a clean merge or empty output', () => {
    expect(parseMergeTreeConflicts('abc123\n')).toEqual([]);
    expect(parseMergeTreeConflicts('abc123\n\nmsg\n')).toEqual([]);
    expect(parseMergeTreeConflicts('')).toEqual([]);
  });
});

describe('ensureForkFresh', () => {
  function deps(over: Partial<ForkFreshDeps> & { behinds?: number[] }): ForkFreshDeps & { calls: string[] } {
    const calls: string[] = [];
    const seq = over.behinds ?? [0];
    let i = 0;
    return {
      calls,
      behind: () => seq[Math.min(i++, seq.length - 1)] ?? 0,
      rebase:
        over.rebase ??
        (() => {
          calls.push('rebase');
          return true;
        }),
      hasWorktree: over.hasWorktree,
      refresh: over.refresh,
    };
  }

  it('fresh branch (fork point equal to main) needs no rebase', () => {
    const d = deps({ behinds: [0] });
    expect(ensureForkFresh('b', d)).toEqual({ ok: true, rebased: false });
    expect(d.calls).toEqual([]);
  });
  it('exactly at the limit is fresh', () => {
    expect(ensureForkFresh('b', deps({ behinds: [MAX_FORK_BEHIND] }))).toEqual({ ok: true, rebased: false });
  });
  it('stale branch is rebased once and passes when the recheck is fresh', () => {
    const d = deps({ behinds: [MAX_FORK_BEHIND + 5, 0] });
    expect(ensureForkFresh('b', d)).toEqual({ ok: true, rebased: true });
    expect(d.calls).toEqual(['rebase']);
  });
  it('refuses when still stale after a successful rebase', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30, 25] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('25');
  });
  it('failed rebase with a worktree refuses with the auto-rebase message and never refreshes', () => {
    let refreshed = false;
    const r = ensureForkFresh(
      'b',
      deps({
        behinds: [30],
        rebase: () => false,
        hasWorktree: () => true,
        refresh: () => {
          refreshed = true;
          return { ok: true };
        },
      }),
    );
    expect(refreshed).toBe(false);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('auto-rebase failed');
  });
  it('failed rebase without refresh deps refuses', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30], rebase: () => false }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('auto-rebase failed');
  });
  it('worktreeless branch refreshes by merge and passes when the recheck is fresh', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30, 0], rebase: () => false, hasWorktree: () => false, refresh: () => ({ ok: true }) }));
    expect(r).toEqual({ ok: true, rebased: true });
  });
  it('worktreeless refresh conflicts are refused and named', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30], rebase: () => false, hasWorktree: () => false, refresh: () => ({ ok: false, conflicts: ['x.ts', 'y.ts'] }) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('x.ts, y.ts');
  });
  it('worktreeless refresh conflict with no names says unknown files', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30], rebase: () => false, hasWorktree: () => false, refresh: () => ({ ok: false, conflicts: [] }) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('unknown files');
  });
  it('worktreeless refresh that leaves the branch still stale is refused', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30, 30], rebase: () => false, hasWorktree: () => false, refresh: () => ({ ok: true }) }));
    expect(r.ok).toBe(false);
  });
  it('honours a custom max', () => {
    expect(ensureForkFresh('b', deps({ behinds: [3] }), 3)).toEqual({ ok: true, rebased: false });
    expect(ensureForkFresh('b', deps({ behinds: [4, 0] }), 3)).toEqual({ ok: true, rebased: true });
  });
});
