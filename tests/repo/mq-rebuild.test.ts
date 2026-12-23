import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeGit, rebuild, selectOwnCommits, worktreeOf, type GitRunner } from '../../tools/ci/mq-rebuild';

/** Fake graph: parents map; log output fixed; ancestor = reachable via parents. */
function fake(log: string[], parents: Record<string, string[]>, onMain: string[]): GitRunner {
  const reach = (from: string, to: string): boolean => from === to || (parents[from] ?? []).some((p) => reach(p, to));
  return (a) => {
    if (a[0] === 'log') return log.join('\n');
    if (a[0] === 'cat-file') return '';
    if (a[0] === 'merge-base') {
      const sha = a[2] as string;
      const ref = a[3] as string;
      if (ref === 'main' ? onMain.some((m) => reach(m, sha)) : reach(ref, sha)) return '';
      throw new Error('no');
    }
    throw new Error(`unexpected ${a.join(' ')}`);
  };
}

describe('selectOwnCommits', () => {
  const parents = { own1: [], own2: ['own1'], bad1: [], bad2: ['bad1'] };
  it('keeps own commits and drops reverted-branch commits', () => {
    const git = fake(['own1', 'bad1', 'bad2', 'own2'], parents, []);
    const r = selectOwnCommits(git, 'me', [{ sha: 'bad2', branch: 'other' }]);
    expect(r.keep).toEqual(['own1', 'own2']);
    expect(r.dropped).toEqual(['bad1', 'bad2']);
  });
  it('ignores a reverted sha already on main and the branch own entry', () => {
    const git = fake(['own1', 'bad1'], parents, ['bad2']);
    expect(selectOwnCommits(git, 'me', [{ sha: 'bad2', branch: 'other' }]).keep).toEqual(['own1', 'bad1']);
    expect(selectOwnCommits(fake(['own1'], parents, []), 'me', [{ sha: 'own1', branch: 'me' }]).keep).toEqual(['own1']);
  });
  it('skips merge commits through --no-merges', () => {
    let seen: string[] = [];
    const git: GitRunner = (a) => { if (a[0] === 'log') seen = a; return ''; };
    selectOwnCommits(git, 'me', []);
    expect(seen).toContain('--no-merges');
  });
});

describe('worktreeOf', () => {
  it('finds the worktree path by branch', () => {
    const p = 'worktree /a\nHEAD x\nbranch refs/heads/main\n\nworktree /b\nHEAD y\nbranch refs/heads/feat\n';
    expect(worktreeOf(p, 'feat')).toBe('/b');
    expect(worktreeOf(p, 'nope')).toBeUndefined();
  });
});

describe('rebuild integration', () => {
  it('drops the reverted commit, cherry-picks own, and restores on conflict', () => {
    mkdirSync('.scratch', { recursive: true });
    const base = mkdtempSync(join(resolve('.scratch'), 'mq-rebuild-'));
    const repo = join(base, 'repo');
    const wt = join(base, 'wt');
    const g = (cwd: string, ...a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 }).trim();
    mkdirSync(repo);
    g(repo, 'init', '-q', '-b', 'main');
    for (const [k, v] of [['user.email', 't@e.com'], ['user.name', 't'], ['commit.gpgsign', 'false']] as const) g(repo, 'config', k, v);
    const commit = (cwd: string, f: string, c: string): string => { writeFileSync(join(cwd, f), c); g(cwd, 'add', f); g(cwd, 'commit', '-qm', `add ${f}`); return g(cwd, 'rev-parse', 'HEAD'); };
    commit(repo, 'base.txt', 'b');
    g(repo, 'worktree', 'add', '-q', '-b', 'me', wt, 'main');
    const bad = commit(wt, 'bad.txt', 'x');
    const own = commit(wt, 'own.txt', 'y');
    g(repo, 'branch', 'other', bad);
    commit(repo, 'main2.txt', 'm');
    const text = `${bad}  # branch=other rc=21\n`;
    const lines: string[] = [];
    expect(rebuild(repo, 'me', true, text, (s) => lines.push(s))).toBe(0);
    expect(g(wt, 'rev-parse', 'HEAD')).toBe(own);
    expect(rebuild(repo, 'me', false, text, (s) => lines.push(s))).toBe(0);
    expect(g(wt, 'log', '--format=%s', 'main..me')).toBe('add own.txt');
    expect(makeGit(wt)(['rev-parse', 'main'])).toBe(g(repo, 'rev-parse', 'main'));
    // conflict: main gains a different own.txt
    const oldTip = g(wt, 'rev-parse', 'me');
    commit(repo, 'own.txt', 'conflicting');
    expect(rebuild(repo, 'me', false, text, (s) => lines.push(s))).toBe(1);
    expect(g(wt, 'rev-parse', 'me')).toBe(oldTip);
    expect(lines.join('\n')).toContain('FAILED');
  });
});
