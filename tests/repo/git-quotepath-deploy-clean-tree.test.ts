import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { changedPaths } from '../../tools/ci/clean-tree-test';
import { pathsChangedSince } from '../../tools/ci/deploy-pages';

const base = join(__dirname, '..', '..', '.scratch', 'git-quotepath-dct');
let dir = '';
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function repoWithChange(): string {
  mkdirSync(base, { recursive: true });
  dir = mkdtempSync(join(base, 'r-'));
  const g = (...a: string[]): string => execFileSync('git', a, { cwd: dir, encoding: 'utf8', timeout: 60_000 }).trim();
  g('init', '-q');
  g('config', 'user.email', 't@t');
  g('config', 'user.name', 't');
  writeFileSync(join(dir, 'a.txt'), 'a');
  g('add', '-A');
  g('commit', '-q', '-m', 'one');
  const first = g('rev-parse', 'HEAD');
  writeFileSync(join(dir, 'café.txt'), 'b');
  writeFileSync(join(dir, 'with space.txt'), 'c');
  g('add', '-A');
  g('commit', '-q', '-m', 'two');
  return first;
}

describe('git path listings keep non-ASCII and spaced names raw', () => {
  it('deploy-pages pathsChangedSince', () => {
    const first = repoWithChange();
    expect(pathsChangedSince(first, dir).filter(Boolean).sort()).toEqual(['café.txt', 'with space.txt']);
  });
  it('clean-tree-test changedPaths', () => {
    const first = repoWithChange();
    expect([...changedPaths(first, dir)].sort()).toEqual(['café.txt', 'with space.txt']);
  });
});
