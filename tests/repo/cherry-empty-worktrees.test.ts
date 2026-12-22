import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cherryEmptyWorktrees } from '../../tools/ci/cherry-empty-worktrees';

const root = resolve('.scratch', `cherry-empty-fixture-${String(process.pid)}`);
const git = (cwd: string, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', timeout: 60_000 });

function commitFile(dir: string, file: string): void {
  writeFileSync(join(dir, file), `${file}\n`);
  git(dir, 'add', '.');
  git(dir, 'commit', '-m', file);
}

describe('cherryEmptyWorktrees', () => {
  it('lists only clean, idle, cherry-empty worktrees', () => {
    rmSync(root, { recursive: true, force: true });
    const main = join(root, 'main');
    mkdirSync(main, { recursive: true });
    git(main, 'init', '-b', 'main');
    writeFileSync(join(main, '.gitignore'), '.scratch/\n');
    commitFile(main, 'a.txt');
    for (const b of ['empty', 'real', 'dirty']) git(main, 'worktree', 'add', '-b', b, join(root, b));
    commitFile(join(root, 'empty'), 'e.txt');
    commitFile(join(root, 'dirty'), 'd.txt');
    commitFile(join(root, 'real'), 'r.txt');
    // empty and dirty are cherry-picked onto main: same patch-id, different sha
    git(main, 'cherry-pick', 'empty', 'dirty');
    writeFileSync(join(root, 'dirty', 'junk.txt'), 'x\n');
    expect(cherryEmptyWorktrees(main)).toEqual(['empty']);
    // a fresh progress.log means the builder is not idle
    mkdirSync(join(root, 'empty', '.scratch'), { recursive: true });
    writeFileSync(join(root, 'empty', '.scratch', 'progress.log'), 'x\n');
    expect(cherryEmptyWorktrees(main, Date.now())).toEqual([]);
    expect(cherryEmptyWorktrees(main, Date.now() + 3 * 3_600_000)).toEqual(['empty']);
    // ancestor shortcut: a branch whose tip is already in main is listed without a cherry walk
    git(main, 'worktree', 'add', '-b', 'anc', join(root, 'anc'));
    const calls: string[] = [];
    const spy = (cwd: string, args: string[]): string => {
      calls.push(args[0] ?? '');
      return git(cwd, ...args);
    };
    expect(cherryEmptyWorktrees(main, Date.now() + 3 * 3_600_000, spy)).toContain('anc');
    const anc = cherryEmptyWorktrees(main, Date.now() + 3 * 3_600_000, (cwd, args) => {
      if (args[0] === 'cherry' && cwd.endsWith('anc')) throw new Error('cherry must not run for ancestor');
      return git(cwd, ...args);
    });
    expect(anc).toContain('anc');
    rmSync(root, { recursive: true, force: true });
  }, 60_000);
});
