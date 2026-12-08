import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { unfinishedText } from '../../tools/ci/coord-worktrees';

// Real git, real unfinishedText, in a throwaway repo OUTSIDE the main checkout (the real repo has ~190 worktrees and is slow).
mkdirSync(resolve('.scratch'), { recursive: true });
const root = realpathSync(mkdtempSync(join(resolve('.scratch'), 'tte-coord-wt-')));
const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

afterAll(() => { rmSync(root, { recursive: true, force: true }); });

describe('unfinishedText against a real temp git repo', () => {
  it('lists dirty and 0-ahead worktrees, not a clean branch that is ahead of main', () => {
    const main = join(root, 'main');
    mkdirSync(main);
    git(main, 'init', '-q', '-b', 'main');
    writeFileSync(join(main, 'a.txt'), 'a\n');
    git(main, 'add', '.');
    git(main, 'commit', '-q', '-m', 'init');
    const wt = (name: string): string => {
      const p = join(root, name);
      git(main, 'worktree', 'add', '-q', '-b', name, p, 'main');
      return p;
    };
    const ahead = wt('b-ahead-clean');
    writeFileSync(join(ahead, 'x.txt'), 'x\n');
    git(ahead, 'add', '.');
    git(ahead, 'commit', '-q', '-m', 'work');
    const dirty = wt('b-dirty');
    writeFileSync(join(dirty, 'y.txt'), 'y\n');
    wt('b-zero');

    const t0 = Date.now();
    const text = unfinishedText(main);
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(text).toContain('b-dirty');
    expect(text).toContain('1 uncommitted file(s)');
    expect(text).toContain('b-zero');
    expect(text).toContain('0 commits ahead of main');
    expect(text).not.toContain('b-ahead-clean');
  });
});
