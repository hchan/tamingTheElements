import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { prepareParentTree } from '../../tools/ci/merge-queue-worktree';
import { repoRoot as ROOT } from './helpers/repo-root';

mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = realpathSync(mkdtempSync(join(ROOT, '.scratch/mq-reuse-wt-')));
afterAll(() => { rmSync(scratch, { recursive: true, force: true }); });

const git = (cwd: string, ...a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 }).trim();

function makeRepo(): { root: string; c1: string; c2: string } {
  const root = join(scratch, `repo-${String(Math.random()).slice(2, 8)}`);
  mkdirSync(join(root, 'node_modules'), { recursive: true });
  git(scratch, 'init', '-q', root);
  git(root, 'config', 'user.email', 't@t');
  git(root, 'config', 'user.name', 't');
  writeFileSync(join(root, 'a.txt'), 'one');
  git(root, 'add', '.');
  git(root, 'commit', '-qm', 'c1');
  const c1 = git(root, 'rev-parse', 'HEAD');
  writeFileSync(join(root, 'a.txt'), 'two');
  git(root, 'commit', '-qam', 'c2');
  return { root, c1, c2: git(root, 'rev-parse', 'HEAD') };
}

describe('merge:queue parent worktree reuse', () => {
  it('adds when missing, then reuses the same worktree (marker in .git survives) and moves it to the new sha', () => {
    const { root, c1, c2 } = makeRepo();
    const dir = join(root, '.scratch', 'merge-queue-parent');
    expect(prepareParentTree(root, dir, c1)).toBe('added');
    expect(readFileSync(join(dir, 'a.txt'), 'utf8')).toBe('one');
    const gitFile = readFileSync(join(dir, '.git'), 'utf8');
    expect(prepareParentTree(root, dir, c2)).toBe('reused');
    expect(readFileSync(join(dir, '.git'), 'utf8')).toBe(gitFile);
    expect(readFileSync(join(dir, 'a.txt'), 'utf8')).toBe('two');
    expect(git(dir, 'rev-parse', 'HEAD')).toBe(c2);
  });

  it('reset discards leftover tracked edits and untracked files, keeps the node_modules link', () => {
    const { root, c1 } = makeRepo();
    const dir = join(root, '.scratch', 'merge-queue-parent');
    prepareParentTree(root, dir, c1);
    expect(lstatSync(join(dir, 'node_modules')).isSymbolicLink()).toBe(true);
    writeFileSync(join(dir, 'a.txt'), 'dirty');
    writeFileSync(join(dir, 'leftover.txt'), 'x');
    mkdirSync(join(dir, 'out'));
    writeFileSync(join(dir, 'out', 'y'), 'y');
    expect(prepareParentTree(root, dir, c1)).toBe('reused');
    expect(readFileSync(join(dir, 'a.txt'), 'utf8')).toBe('one');
    expect(existsSync(join(dir, 'leftover.txt'))).toBe(false);
    expect(existsSync(join(dir, 'out'))).toBe(false);
    expect(lstatSync(join(dir, 'node_modules')).isSymbolicLink()).toBe(true);
  });

  it('recreates when the directory is missing or broken', () => {
    const { root, c1 } = makeRepo();
    const dir = join(root, '.scratch', 'merge-queue-parent');
    prepareParentTree(root, dir, c1);
    rmSync(dir, { recursive: true, force: true });
    expect(prepareParentTree(root, dir, c1)).toBe('added');
    rmSync(join(dir, '.git'));
    expect(prepareParentTree(root, dir, c1)).toBe('added');
    expect(readFileSync(join(dir, 'a.txt'), 'utf8')).toBe('one');
  });

  it('runOnParent no longer adds and removes a worktree per call', () => {
    const src = readFileSync(join(ROOT, 'tools/ci/merge-queue.ts'), 'utf8');
    expect(src).toContain('prepareParentTree(');
    expect(src).not.toMatch(/'worktree', 'add'/);
    expect(src).not.toMatch(/'worktree', 'remove', '--force', dir/);
  });
});
