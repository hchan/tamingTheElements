import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  alreadyMerged, ensureForkFresh, EXIT_STALE_FORK, forkBehind, MAX_FORK_BEHIND, parseMergeTreeConflicts, staleForkMessage,
  type ForkFreshDeps,
} from '../../tools/ci/merge-queue-fork';

const scratch = resolve(__dirname, '../../.scratch');
const sh = (cwd: string, ...a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', timeout: 30_000 }).trim();

/** Temp repo: main has `base`; branch `b` forks there with one commit; then main gains `n` first-parent commits. */
function repo(n: number): string {
  mkdirSync(scratch, { recursive: true });
  const d = mkdtempSync(join(scratch, 'fork-'));
  sh(d, 'init', '-q', '-b', 'main');
  sh(d, 'config', 'user.email', 't@t');
  sh(d, 'config', 'user.name', 't');
  sh(d, 'commit', '-q', '--allow-empty', '-m', 'base');
  sh(d, 'branch', 'b');
  sh(d, 'checkout', '-q', 'b');
  sh(d, 'commit', '-q', '--allow-empty', '-m', 'branch work');
  sh(d, 'checkout', '-q', 'main');
  for (let i = 0; i < n; i++) sh(d, 'commit', '-q', '--allow-empty', '-m', `m${String(i)}`);
  return d;
}

describe('constants', () => {
  it('limit and exit code', () => {
    expect(MAX_FORK_BEHIND).toBe(20);
    expect(EXIT_STALE_FORK).toBe(8);
  });
});

describe('forkBehind / alreadyMerged (temp repo)', () => {
  it('counts main commits the branch lacks', () => {
    expect(forkBehind('b', repo(3))).toBe(3);
    expect(forkBehind('b', repo(0))).toBe(0);
  });
  it('counts a merge once (first parent), not its side commits', () => {
    const d = repo(1);
    sh(d, 'checkout', '-q', '-b', 'side', 'main');
    sh(d, 'commit', '-q', '--allow-empty', '-m', 's1');
    sh(d, 'commit', '-q', '--allow-empty', '-m', 's2');
    sh(d, 'checkout', '-q', 'main');
    sh(d, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side');
    expect(forkBehind('b', d)).toBe(2);
  });
  it('honours the `into` argument', () => {
    const d = repo(3);
    expect(forkBehind('b', d, 'main~2')).toBe(1);
  });
  it('alreadyMerged is false until the branch is merged', () => {
    const d = repo(1);
    expect(alreadyMerged('b', d)).toBe(false);
    sh(d, 'merge', '-q', '--no-ff', '-m', 'merge b', 'b');
    expect(alreadyMerged('b', d)).toBe(true);
    expect(alreadyMerged('main', d, 'b')).toBe(false);
  });
});

describe('staleForkMessage', () => {
  it('is undefined at or under the limit', () => {
    expect(staleForkMessage('b', 20)).toBeUndefined();
    expect(staleForkMessage('b', 0)).toBeUndefined();
    expect(staleForkMessage('b', 5, 5)).toBeUndefined();
  });
  it('refuses over the limit and names branch, count, limit and the override', () => {
    const m = staleForkMessage('feat', 21) as string;
    expect(m).toContain('feat forked 21 first-parent commits behind main (limit 20)');
    expect(m).toContain('git checkout -B feat main');
    expect(m).toContain('--allow-stale');
    expect(staleForkMessage('b', 6, 5)).toContain('(limit 5)');
  });
});

describe('parseMergeTreeConflicts', () => {
  it('reads file names after the tree oid line up to the blank line', () => {
    expect(parseMergeTreeConflicts('abc123\na.txt\nb/c.txt\n\nAuto-merging a.txt\nCONFLICT (content): x\n')).toEqual(['a.txt', 'b/c.txt']);
  });
  it('dedupes repeated names and returns [] for a clean merge', () => {
    expect(parseMergeTreeConflicts('abc\na.txt\na.txt\n\nmsg\n')).toEqual(['a.txt']);
    expect(parseMergeTreeConflicts('abc\n')).toEqual([]);
  });
});

describe('ensureForkFresh', () => {
  const deps = (over: Partial<ForkFreshDeps> & { behinds: number[] }): ForkFreshDeps & { calls: string[] } => {
    const calls: string[] = [];
    const seq = [...over.behinds];
    return {
      calls,
      behind: () => seq.shift() ?? 0,
      rebase: over.rebase ?? ((): boolean => { calls.push('rebase'); return true; }),
      hasWorktree: over.hasWorktree,
      refresh: over.refresh,
    };
  };
  it('passes a fresh branch without rebasing', () => {
    const d = deps({ behinds: [20] });
    expect(ensureForkFresh('b', d)).toEqual({ ok: true, rebased: false });
    expect(d.calls).toEqual([]);
  });
  it('rebases a stale branch once and rechecks', () => {
    const d = deps({ behinds: [30, 0] });
    expect(ensureForkFresh('b', d)).toEqual({ ok: true, rebased: true });
    expect(d.calls).toEqual(['rebase']);
  });
  it('refuses when still stale after a rebase', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30, 25] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('forked 25');
  });
  it('refuses with the auto-rebase message when rebase fails and a worktree exists', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30], rebase: () => false, hasWorktree: () => true, refresh: () => ({ ok: true }) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('auto-rebase failed');
  });
  it('refuses with the auto-rebase message when no refresh dep is given', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30], rebase: () => false }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('auto-rebase failed');
  });
  it('worktree-less: a clean refresh counts as rebased once behind recovers', () => {
    let refreshed = 0;
    const r = ensureForkFresh('b', deps({ behinds: [30, 0], rebase: () => false, hasWorktree: () => false, refresh: () => { refreshed++; return { ok: true }; } }));
    expect(r).toEqual({ ok: true, rebased: true });
    expect(refreshed).toBe(1);
  });
  it('worktree-less: conflicts are refused and named', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30], rebase: () => false, hasWorktree: () => false, refresh: () => ({ ok: false, conflicts: ['x.ts', 'y.ts'] }) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('conflicts in: x.ts, y.ts');
  });
  it('worktree-less: empty conflict list says unknown files', () => {
    const r = ensureForkFresh('b', deps({ behinds: [30], rebase: () => false, hasWorktree: () => false, refresh: () => ({ ok: false, conflicts: [] }) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('unknown files');
  });
  it('honours a custom max', () => {
    expect(ensureForkFresh('b', deps({ behinds: [5] }), 5)).toEqual({ ok: true, rebased: false });
    expect(ensureForkFresh('b', deps({ behinds: [6, 0] }), 5)).toEqual({ ok: true, rebased: true });
  });
});
